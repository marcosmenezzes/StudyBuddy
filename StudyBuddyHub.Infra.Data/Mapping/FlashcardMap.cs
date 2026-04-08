using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudyBuddyHub.Domain.Entities;

namespace StudyBuddyHub.Infra.Data.Mapping;

public class FlashcardMap : BaseMap<Flashcard>
{
    public override void ConfigureEntity(EntityTypeBuilder<Flashcard> builder)
    {
        builder.ToTable("Flashcards");

        builder.Property(x => x.Front)
            .IsRequired()
            .HasMaxLength(2000);

        builder.Property(x => x.Back)
            .IsRequired()
            .HasMaxLength(4000);

        builder.Property(x => x.Hint)
            .HasMaxLength(1000);

        builder.HasOne(x => x.Deck)
            .WithMany(x => x.Cards)
            .HasForeignKey(x => x.DeckId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
