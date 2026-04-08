using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudyBuddyHub.Domain.Entities;

namespace StudyBuddyHub.Infra.Data.Mapping;

public class StudyQuestionMap : BaseMap<StudyQuestion>
{
    public override void ConfigureEntity(EntityTypeBuilder<StudyQuestion> builder)
    {
        builder.ToTable("StudyQuestions");

        builder.Property(x => x.Prompt)
            .IsRequired()
            .HasMaxLength(2000);

        builder.Property(x => x.ExpectedAnswer)
            .IsRequired()
            .HasMaxLength(4000);

        builder.HasOne(x => x.Summary)
            .WithMany(x => x.StudyQuestions)
            .HasForeignKey(x => x.SummaryId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Deck)
            .WithMany(x => x.Questions)
            .HasForeignKey(x => x.DeckId)
            .OnDelete(DeleteBehavior.NoAction);
    }
}
