using System.ComponentModel.DataAnnotations;

namespace StudyBuddyHub.WebApi.Models.Summaries;

public class UpsertSummaryRequest
{
    [Required]
    public Guid SubjectId { get; set; }

    [Required]
    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string Excerpt { get; set; } = string.Empty;

    public string Content { get; set; } = string.Empty;

    [MaxLength(500)]
    public string Tags { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Template { get; set; }
}
