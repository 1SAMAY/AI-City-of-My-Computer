use windows::{
    Foundation::TimeSpan,
    Media::SpeechRecognition::{
        SpeechRecognitionConfidence, SpeechRecognitionListConstraint,
        SpeechRecognitionResultStatus, SpeechRecognizer,
    },
    core::HSTRING,
};
use windows_collections::IIterable;
const COMMANDS: &[&str] = &[
    "show cpu",
    "show memory",
    "show background processes",
    "what changed today",
    "take me to chrome",
    "show biggest app",
    "most active app",
    "show hardware",
    "show report",
    "cpu map",
    "memory map",
    "normal map",
    "start tour",
    "go home",
];

fn recognize() -> windows::core::Result<Option<String>> {
    let engine = SpeechRecognizer::new()?;
    let phrases: IIterable<HSTRING> = COMMANDS
        .iter()
        .map(|s| HSTRING::from(*s))
        .collect::<Vec<_>>()
        .into();
    let list = SpeechRecognitionListConstraint::Create(&phrases)?;
    engine.Constraints()?.Append(&list)?;
    let timeouts = engine.Timeouts()?;
    timeouts.SetInitialSilenceTimeout(TimeSpan {
        Duration: 60_000_000,
    })?;
    timeouts.SetBabbleTimeout(TimeSpan {
        Duration: 50_000_000,
    })?;
    if engine.CompileConstraintsAsync()?.join()?.Status()? != SpeechRecognitionResultStatus::Success
    {
        engine.Close()?;
        return Ok(None);
    }
    let result = engine.RecognizeAsync()?.join()?;
    engine.Close()?;
    if result.Status()? != SpeechRecognitionResultStatus::Success
        || !matches!(
            result.Confidence()?,
            SpeechRecognitionConfidence::High | SpeechRecognitionConfidence::Medium
        )
    {
        return Ok(None);
    }
    let text = result.Text()?.to_string().to_lowercase();
    Ok(COMMANDS.contains(&text.as_str()).then_some(text))
}

#[tauri::command]
pub async fn listen_once() -> Result<String, String> {
    static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
    tauri::async_runtime::spawn_blocking(||{
        let _guard=LOCK.try_lock().map_err(|_|"Already listening")?;
        recognize().map_err(|_|"Check Windows microphone access and install an English speech pack, or type your command.")?.ok_or_else(||"No matching phrase. Try “show memory” or type your command.".to_string())
    }).await.map_err(|_|"Speech service unavailable")?
}
