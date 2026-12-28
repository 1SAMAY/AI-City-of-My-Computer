use std::{collections::HashMap, net::IpAddr, sync::Mutex, time::Instant};
#[link(name = "iphlpapi")]
unsafe extern "system" {
    fn GetExtendedTcpTable(
        table: *mut u32,
        size: *mut u32,
        order: i32,
        family: u32,
        class: u32,
        res: u32,
    ) -> u32;
    fn GetPerTcpConnectionEStats(
        row: *const u32,
        kind: u32,
        rw: *mut u8,
        v: u32,
        n: u32,
        ros: *mut u8,
        v2: u32,
        n2: u32,
        rod: *mut u64,
        v3: u32,
        n3: u32,
    ) -> u32;
}
#[link(name = "kernel32")]
unsafe extern "system" {
    fn GetUserDefaultGeoName(buf: *mut u16, n: i32) -> i32;
}

fn country(ip: &[u8]) -> String {
    let db: &[u8] = if ip.len() == 4 {
        include_bytes!("ip4.bin")
    } else {
        include_bytes!("ip6.bin")
    };
    let n = ip.len();
    let stride = 2 * n + 2;
    let (mut a, mut b) = (0, db.len() / stride);
    while a < b {
        let m = (a + b) / 2;
        let row = &db[m * stride..(m + 1) * stride];
        if ip < &row[..n] {
            b = m
        } else if ip > &row[n..2 * n] {
            a = m + 1
        } else {
            return String::from_utf8_lossy(&row[2 * n..]).into_owned();
        }
    }
    "??".into()
}
type Connection = (u32, String, Option<(f64, f64)>);
type Counters = HashMap<[u32; 6], (u64, u64)>;
static LAST: Mutex<Option<(Instant, Counters)>> = Mutex::new(None);

#[derive(serde::Serialize)]
pub struct Report {
    home: String,
    rows: Vec<Connection>,
    partial: bool,
}

fn sample() -> Report {
    let mut prev = LAST.lock().unwrap_or_else(|e| e.into_inner());
    let now = Instant::now();
    let mut next = Counters::new();
    let mut home = [0u16; 16];
    let len = unsafe { GetUserDefaultGeoName(home.as_mut_ptr(), 16) };
    let mut report = Report {
        home: if len == 3 {
            String::from_utf16_lossy(&home[..2])
        } else {
            String::new()
        },
        rows: vec![],
        partial: false,
    };
    for (af, width) in [(2, 6), (23, 14)] {
        let mut buf = vec![0u32; 16384];
        let mut size = 65536;
        // TCP_TABLE_OWNER_PID_CONNECTIONS. Windows reports required buffer size in bytes.
        let mut status = unsafe { GetExtendedTcpTable(buf.as_mut_ptr(), &mut size, 0, af, 4, 0) };
        if status == 122 && size <= 8_388_608 {
            buf.resize(size.div_ceil(4) as usize, 0);
            status = unsafe { GetExtendedTcpTable(buf.as_mut_ptr(), &mut size, 0, af, 4, 0) };
        }
        if status != 0 {
            report.partial = true;
            continue;
        }
        for row in buf[1..].chunks_exact(width).take(buf[0] as usize) {
            if report.rows.len() >= 2048 {
                report.partial = true;
                break;
            }
            let ip: IpAddr = if af == 2 {
                if row[0] != 5 {
                    continue;
                }
                row[3].to_ne_bytes().into()
            } else {
                if row[12] != 5 {
                    continue;
                }
                let mut raw = [0u8; 16];
                for (i, x) in row[6..10].iter().enumerate() {
                    raw[i * 4..i * 4 + 4].copy_from_slice(&x.to_ne_bytes())
                }
                IpAddr::from(raw).to_canonical()
            };
            let code = match ip {
                IpAddr::V4(x)
                    if !x.is_private()
                        && !x.is_loopback()
                        && !x.is_link_local()
                        && !x.is_unspecified()
                        && !(x.octets()[0] == 100 && (64..128).contains(&x.octets()[1])) =>
                {
                    country(&x.octets())
                }
                IpAddr::V6(x) if x.octets()[0] & 0xe0 == 0x20 => country(&x.octets()),
                _ => continue,
            };
            let mut speed = None;
            if af == 2 {
                // First five DWORDs are MIB_TCPROW. TCP_ESTATS_DATA_ROD_v0 is 96 bytes on x64.
                let mut data = [0u64; 12];
                let mut enabled = 0u8;
                let ok = unsafe {
                    GetPerTcpConnectionEStats(
                        row.as_ptr(),
                        1,
                        &mut enabled,
                        0,
                        1,
                        std::ptr::null_mut(),
                        0,
                        0,
                        data.as_mut_ptr(),
                        0,
                        96,
                    )
                };
                if ok == 0 && enabled != 0 {
                    let key: [u32; 6] = row.try_into().unwrap();
                    let (rx, tx) = (data[2], data[0]);
                    if let Some((then, old)) = &*prev
                        && let Some(&(a, b)) = old.get(&key)
                        && rx >= a
                        && tx >= b
                    {
                        let dt = now.duration_since(*then).as_secs_f64().max(0.001);
                        speed = Some(((rx - a) as f64 / dt, (tx - b) as f64 / dt));
                    }
                    next.insert(key, (rx, tx));
                }
            }
            report.rows.push((row[width - 1], code, speed));
        }
    }
    *prev = Some((now, next));
    report
}
#[tauri::command]
pub async fn connections() -> Result<Report, String> {
    tauri::async_runtime::spawn_blocking(sample)
        .await
        .map_err(|e| e.to_string())
}
#[test]
fn ranges() {
    assert_eq!(country(&[1, 0, 0, 0]), "AU");
    assert_eq!(country(&[1, 0, 0, 255]), "AU");
    assert_eq!(country(&[1, 0, 1, 0]), "CN");
    assert!(!sample().home.is_empty())
}
