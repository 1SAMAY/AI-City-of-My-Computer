use serde::Serialize;
use sysinfo::System;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HardwareProfile {
    pub total_memory_mb: u64,
    pub logical_cpus: usize,
    pub physical_cores: Option<usize>,
    pub suggested_quality: &'static str,
    pub reason: &'static str,
}

pub fn probe() -> HardwareProfile {
    let system = System::new_all();
    let total_memory_mb = system.total_memory() / 1024 / 1024;
    let logical_cpus = system.cpus().len();
    let (suggested_quality, reason) = recommendation(total_memory_mb, logical_cpus);
    HardwareProfile {
        total_memory_mb,
        logical_cpus,
        physical_cores: System::physical_core_count(),
        suggested_quality,
        reason,
    }
}

fn recommendation(memory_mb: u64, logical_cpus: usize) -> (&'static str, &'static str) {
    if memory_mb < 8 * 1024 || logical_cpus < 4 {
        ("eco", "Less than 8 GB RAM or fewer than 4 logical processors")
    } else {
        ("balanced", "At least 8 GB RAM and 4 logical processors; GPU memory is unknown")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn conservative_quality_thresholds_are_stable() {
        assert_eq!(recommendation(4 * 1024, 8).0, "eco");
        assert_eq!(recommendation(16 * 1024, 2).0, "eco");
        assert_eq!(recommendation(8 * 1024, 4).0, "balanced");
        assert_eq!(recommendation(64 * 1024, 32).0, "balanced");
    }
}
