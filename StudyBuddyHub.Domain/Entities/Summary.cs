namespace StudyBuddyHub.Domain.Entities;

public class Summary : BaseEntity
{
    public Guid SubjectId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Excerpt { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string Tags { get; set; } = string.Empty;
    public string? Template { get; set; }

    public Subject? Subject { get; set; }
    public ICollection<StudyQuestion> StudyQuestions { get; set; } = [];
}
