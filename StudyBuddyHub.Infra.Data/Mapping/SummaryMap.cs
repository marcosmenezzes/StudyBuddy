using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudyBuddyHub.Domain.Entities;

namespace StudyBuddyHub.Infra.Data.Mapping;

public class SummaryMap : BaseMap<Summary>
{
    public override void ConfigureEntity(EntityTypeBuilder<Summary> builder)
    {
        builder.ToTable("Summaries");

        builder.Property(x => x.Title)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(x => x.Excerpt)
            .HasMaxLength(1000);

        builder.Property(x => x.Content)
            .HasMaxLength(15000);

        builder.Property(x => x.Tags)
            .HasMaxLength(500);

        builder.Property(x => x.Template)
            .HasMaxLength(100);

        builder.HasOne(x => x.Subject)
            .WithMany(x => x.Summaries)
            .HasForeignKey(x => x.SubjectId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
