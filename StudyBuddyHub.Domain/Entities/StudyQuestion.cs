namespace StudyBuddyHub.Domain.Entities;

public class StudyQuestion : BaseEntity
{
    public Guid SummaryId { get; set; }
    public Guid DeckId { get; set; }
    public int SortOrder { get; set; }
    public string Prompt { get; set; } = string.Empty;
    public string ExpectedAnswer { get; set; } = string.Empty;

    public Summary? Summary { get; set; }
    public FlashcardDeck? Deck { get; set; }
}
