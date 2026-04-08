using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.Infra.Data.Context;

namespace StudyBuddyHub.WebApi.Controllers;

[Authorize]
[ApiController]
[Route("api/decks")]
public class DecksController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public DecksController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var decks = await _dbContext.Decks
            .AsNoTracking()
            .Include(x => x.Subject)
            .Include(x => x.Cards)
            .Include(x => x.Questions.OrderBy(question => question.SortOrder))
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);

        return Ok(decks);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var deck = await _dbContext.Decks
            .AsNoTracking()
            .Include(x => x.Subject)
            .Include(x => x.Cards)
            .Include(x => x.Questions.OrderBy(question => question.SortOrder))
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (deck is null)
        {
            return NotFound("Deck nao encontrado.");
        }

        return Ok(deck);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] FlashcardDeck deck, CancellationToken cancellationToken)
    {
        if (!await _dbContext.Subjects.AnyAsync(x => x.Id == deck.SubjectId, cancellationToken))
        {
            return BadRequest("Materia informada nao existe.");
        }

        deck.Name = deck.Name.Trim();
        deck.Description = deck.Description?.Trim();

        await _dbContext.Decks.AddAsync(deck, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = deck.Id }, deck);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] FlashcardDeck deck, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Decks.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Deck nao encontrado.");
        }

        existing.SubjectId = deck.SubjectId;
        existing.Name = deck.Name.Trim();
        existing.Description = deck.Description?.Trim();
        existing.MasteryLevel = deck.MasteryLevel;
        existing.LastStudiedAt = deck.LastStudiedAt;

        await _dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Decks
            .Include(x => x.Questions)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Deck nao encontrado.");
        }

        if (existing.Questions.Count > 0)
        {
            _dbContext.StudyQuestions.RemoveRange(existing.Questions);
        }

        _dbContext.Decks.Remove(existing);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }
}
