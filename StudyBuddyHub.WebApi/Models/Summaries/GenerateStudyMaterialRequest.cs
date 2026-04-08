namespace StudyBuddyHub.WebApi.Models.Summaries;

public class GenerateStudyMaterialRequest
{
    public int FlashcardCount { get; set; } = 5;
    public int QuestionCount { get; set; } = 5;
}
