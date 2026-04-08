namespace StudyBuddyHub.Domain.Entities;

public class Flashcard : BaseEntity
{
    public Guid DeckId { get; set; }
    public string Front { get; set; } = string.Empty;
    public string Back { get; set; } = string.Empty;
    public string? Hint { get; set; }
    public bool IsNew { get; set; } = true;
    public DateTime? NextReviewAt { get; set; }

    public FlashcardDeck? Deck { get; set; }
}
