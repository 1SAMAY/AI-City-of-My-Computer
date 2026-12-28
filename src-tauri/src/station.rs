use std::{
    path::PathBuf,
    sync::{LazyLock, Mutex},
};
use sysinfo::{Components, Disks, System};
#[derive(Debug, serde::Serialize)]
pub struct Vitals {
    volumes: Vec<(String, u64, u64)>,
    cpu: f32,
    ram: f32,
    disk: Option<f32>,
    removable: usize,
    temp: Option<f32>,
    gpu: Option<f64>,
    recycled: Option<i64>,
    bluetooth: bool,
}
#[repr(C)]
struct Bin {
    size: u32,
    bytes: i64,
    count: i64,
}
#[link(name = "shell32")]
unsafe extern "system" {
    fn SHQueryRecycleBinW(root: *const u16, bin: *mut Bin) -> i32;
}
#[link(name = "bthprops")]
unsafe extern "system" {
    fn BluetoothFindFirstRadio(params: *const u32, radio: *mut usize) -> usize;
    fn BluetoothFindRadioClose(h: usize) -> i32;
}
#[link(name = "kernel32")]
unsafe extern "system" {
    fn CloseHandle(h: usize) -> i32;
}
#[link(name = "pdh")]
unsafe extern "system" {
    fn PdhOpenQueryW(s: *const u16, v: usize, h: *mut usize) -> u32;
    fn PdhAddEnglishCounterW(h: usize, s: *const u16, v: usize, c: *mut usize) -> u32;
    fn PdhCollectQueryData(h: usize) -> u32;
    fn PdhGetFormattedCounterArrayW(
        c: usize,
        f: u32,
        b: *mut u32,
        n: *mut u32,
        p: *mut Item,
    ) -> u32;
    fn PdhCloseQuery(h: usize) -> u32;
}
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Item {
    name: usize,
    status: u32,
    value: f64,
}
fn gpu() -> Option<f64> {
    static QUERY: LazyLock<Option<(usize, usize)>> = LazyLock::new(|| unsafe {
        let (mut q, mut c) = (0, 0);
        if PdhOpenQueryW(std::ptr::null(), 0, &mut q) != 0 {
            return None;
        }
        let path: Vec<_> = r"\GPU Engine(*)\Utilization Percentage"
            .encode_utf16()
            .chain([0])
            .collect();
        if PdhAddEnglishCounterW(q, path.as_ptr(), 0, &mut c) != 0 {
            PdhCloseQuery(q);
            return None;
        }
        Some((q, c))
    });
    let (q, c) = (*QUERY)?;
    unsafe {
        if PdhCollectQueryData(q) != 0 {
            return None;
        }
        let (mut bytes, mut count) = (0, 0);
        PdhGetFormattedCounterArrayW(c, 0x200, &mut bytes, &mut count, std::ptr::null_mut());
        if bytes == 0 || bytes > 16_000_000 {
            return None;
        }
        let mut data = vec![Item::default(); (bytes as usize).div_ceil(size_of::<Item>())];
        if PdhGetFormattedCounterArrayW(c, 0x200, &mut bytes, &mut count, data.as_mut_ptr()) != 0 {
            return None;
        }
        data.iter()
            .take(count as usize)
            .filter(|i| i.status <= 1 && i.value.is_finite())
            .map(|i| i.value)
            .reduce(f64::max)
    }
}
pub fn sample(s: &System) -> Vitals {
    static DISKS: LazyLock<Mutex<Disks>> = LazyLock::new(Default::default);
    let mut disks = DISKS.lock().unwrap_or_else(|e| e.into_inner());
    disks.refresh(true);
    let mut bin = Bin {
        size: size_of::<Bin>() as u32,
        bytes: 0,
        count: 0,
    };
    let recycled =
        unsafe { (SHQueryRecycleBinW(std::ptr::null(), &mut bin) == 0).then_some(bin.count) };
    let mut radio = 0;
    let bluetooth = unsafe {
        let find = BluetoothFindFirstRadio(&4, &mut radio);
        if find != 0 {
            BluetoothFindRadioClose(find);
            CloseHandle(radio);
        }
        find != 0
    };
    let temp = Components::new_with_refreshed_list()
        .iter()
        .filter(|c| c.label().to_lowercase().contains("cpu"))
        .filter_map(|c| c.temperature())
        .reduce(f32::max);
    Vitals {
        volumes: disks
            .iter()
            .filter(|d| d.total_space() > 0)
            .map(|d| {
                (
                    d.mount_point().display().to_string(),
                    d.total_space(),
                    d.available_space(),
                )
            })
            .collect(),
        cpu: s.global_cpu_usage(),
        ram: s.used_memory() as f32 * 100. / s.total_memory().max(1) as f32,
        disk: disks
            .iter()
            .filter(|d| !d.is_removable() && d.total_space() > 0)
            .map(|d| 100. - 100. * d.available_space() as f32 / d.total_space() as f32)
            .reduce(f32::max),
        removable: disks.iter().filter(|d| d.is_removable()).count(),
        gpu: gpu(),
        temp,
        recycled,
        bluetooth,
    }
}
// Only a unique existing Start menu link can be opened. Never execute registry uninstall strings.
pub fn launch(name: String) -> Result<(), String> {
    let mut found = Vec::new();
    let mut queue: Vec<PathBuf> = ["APPDATA", "ProgramData"]
        .iter()
        .filter_map(std::env::var_os)
        .map(|p| PathBuf::from(p).join(r"Microsoft\Windows\Start Menu\Programs"))
        .collect();
    while let Some(dir) = queue.pop() {
        for e in std::fs::read_dir(dir).into_iter().flatten().flatten() {
            let Ok(ft) = e.file_type() else { continue };
            let p = e.path();
            if ft.is_dir() {
                queue.push(p)
            } else if ft.is_file()
                && p.extension().is_some_and(|x| x.eq_ignore_ascii_case("lnk"))
                && p.file_stem()
                    .is_some_and(|x| x.to_string_lossy().eq_ignore_ascii_case(&name))
            {
                found.push(p)
            }
        }
    }
    if found.len() != 1 || name.to_lowercase().contains("uninstall") {
        return Err("No unique matching Start menu shortcut".into());
    }
    std::process::Command::new(
        std::path::PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows path unavailable")?)
            .join("explorer.exe"),
    )
    .arg(&found[0])
    .spawn()
    .map(|_| ())
    .map_err(|_| "Unable to launch shortcut".into())
}
