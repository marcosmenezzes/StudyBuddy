using StudyBuddyHub.Domain.Entities.Enums;

namespace StudyBuddyHub.Domain.Entities;

public class StudyTask : BaseEntity
{
    public Guid SubjectId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime? DueDate { get; set; }
    public bool Completed { get; set; }
    public TaskType Type { get; set; }
    public TaskPriority Priority { get; set; } = TaskPriority.Medium;

    public Subject? Subject { get; set; }
}
