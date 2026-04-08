namespace StudyBuddyHub.WebApi.Configuration;

public class OllamaOptions
{
    public const string SectionName = "Ollama";

    public string BaseUrl { get; set; } = "http://localhost:11434/";
    public string Model { get; set; } = "gemma4:26b";
    public string FastModel { get; set; } = "gemma:7b";
    public string QualityModel { get; set; } = "gemma4:26b";
    public double Temperature { get; set; } = 0.2;
    public int TimeoutSeconds { get; set; } = 180;
    public string KeepAlive { get; set; } = "30m";
}
