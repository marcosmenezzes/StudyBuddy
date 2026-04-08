using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudyBuddyHub.Domain.Entities;

namespace StudyBuddyHub.Infra.Data.Mapping;

public class FlashcardDeckMap : BaseMap<FlashcardDeck>
{
    public override void ConfigureEntity(EntityTypeBuilder<FlashcardDeck> builder)
    {
        builder.ToTable("FlashcardDecks");

        builder.Property(x => x.Name)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.Description)
            .HasMaxLength(2000);

        builder.HasOne(x => x.Subject)
            .WithMany(x => x.Decks)
            .HasForeignKey(x => x.SubjectId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
