using StudyBuddyHub.Domain.Entities.Enums;

namespace StudyBuddyHub.Domain.Entities;

public class CalendarEvent : BaseEntity
{
    public Guid? SubjectId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public string Color { get; set; } = "#3B82F6";
    public string? Location { get; set; }
    public CalendarEventType Type { get; set; }

    public Subject? Subject { get; set; }
}
