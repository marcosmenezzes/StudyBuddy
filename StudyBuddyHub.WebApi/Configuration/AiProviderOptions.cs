namespace StudyBuddyHub.WebApi.Configuration;

public class AiProviderOptions
{
    public const string SectionName = "AiProvider";

    public string Mode { get; set; } = "Hybrid";
    public RemoteAiOptions Remote { get; set; } = new();
}

public class RemoteAiOptions
{
    public string BaseUrl { get; set; } = "https://api.example.com/v1/";
    public string ApiKey { get; set; } = string.Empty;
    public string Model { get; set; } = "provider/model-name";
    public double Temperature { get; set; } = 0.2;
    public bool EnableThinking { get; set; } = false;
    public int TimeoutSeconds { get; set; } = 120;
}
