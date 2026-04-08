namespace StudyBuddyHub.WebApi.Models.Summaries;

public class GenerateStudyMaterialResponse
{
    public Guid DeckId { get; set; }
    public string DeckName { get; set; } = string.Empty;
    public Guid TaskId { get; set; }
    public string TaskTitle { get; set; } = string.Empty;
    public int FlashcardsGenerated { get; set; }
    public string[] SuggestedQuestions { get; set; } = [];
}
