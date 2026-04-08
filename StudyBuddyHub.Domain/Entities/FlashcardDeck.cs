namespace StudyBuddyHub.Domain.Entities;

public class FlashcardDeck : BaseEntity
{
    public Guid SubjectId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int MasteryLevel { get; set; }
    public DateTime? LastStudiedAt { get; set; }

    public Subject? Subject { get; set; }
    public ICollection<Flashcard> Cards { get; set; } = [];
    public ICollection<StudyQuestion> Questions { get; set; } = [];
}
