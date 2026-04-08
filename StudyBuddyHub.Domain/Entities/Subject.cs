namespace StudyBuddyHub.Domain.Entities;

public class Subject : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public int Period { get; set; }
    public string Color { get; set; } = "#2DD4BF";
    public string? Professor { get; set; }
    public string? Description { get; set; }

    public ICollection<StudyTask> Tasks { get; set; } = [];
    public ICollection<Summary> Summaries { get; set; } = [];
    public ICollection<FlashcardDeck> Decks { get; set; } = [];
    public ICollection<CalendarEvent> Events { get; set; } = [];
}
