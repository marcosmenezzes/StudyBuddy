using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudyBuddyHub.Domain.Entities;

namespace StudyBuddyHub.Infra.Data.Mapping;

public class StudyTaskMap : BaseMap<StudyTask>
{
    public override void ConfigureEntity(EntityTypeBuilder<StudyTask> builder)
    {
        builder.ToTable("Tasks");

        builder.Property(x => x.Title)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(x => x.Description)
            .HasMaxLength(2000);

        builder.Property(x => x.Type)
            .HasConversion<string>()
            .HasMaxLength(30);

        builder.Property(x => x.Priority)
            .HasConversion<string>()
            .HasMaxLength(20);

        builder.HasOne(x => x.Subject)
            .WithMany(x => x.Tasks)
            .HasForeignKey(x => x.SubjectId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
