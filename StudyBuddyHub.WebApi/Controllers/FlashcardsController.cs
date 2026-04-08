using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.Infra.Data.Context;

namespace StudyBuddyHub.WebApi.Controllers;

[Authorize]
[ApiController]
[Route("api/flashcards")]
public class FlashcardsController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public FlashcardsController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var cards = await _dbContext.Flashcards
            .AsNoTracking()
            .Include(x => x.Deck)
            .ThenInclude(x => x!.Subject)
            .OrderBy(x => x.NextReviewAt)
            .ToListAsync(cancellationToken);

        return Ok(cards);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var card = await _dbContext.Flashcards
            .AsNoTracking()
            .Include(x => x.Deck)
            .ThenInclude(x => x!.Subject)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (card is null)
        {
            return NotFound("Flashcard nao encontrado.");
        }

        return Ok(card);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Flashcard card, CancellationToken cancellationToken)
    {
        if (!await _dbContext.Decks.AnyAsync(x => x.Id == card.DeckId, cancellationToken))
        {
            return BadRequest("Deck informado nao existe.");
        }

        card.Front = card.Front.Trim();
        card.Back = card.Back.Trim();
        card.Hint = card.Hint?.Trim();

        await _dbContext.Flashcards.AddAsync(card, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = card.Id }, card);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] Flashcard card, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Flashcards.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Flashcard nao encontrado.");
        }

        existing.DeckId = card.DeckId;
        existing.Front = card.Front.Trim();
        existing.Back = card.Back.Trim();
        existing.Hint = card.Hint?.Trim();
        existing.IsNew = card.IsNew;
        existing.NextReviewAt = card.NextReviewAt;

        await _dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Flashcards.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Flashcard nao encontrado.");
        }

        _dbContext.Flashcards.Remove(existing);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }
}
