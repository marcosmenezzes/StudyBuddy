using Microsoft.EntityFrameworkCore;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.Domain.Entities.Enums;
using StudyBuddyHub.Infra.Data.Context;

namespace StudyBuddyHub.WebApi;

public static class Seed
{
    public static async Task SeedAsync(WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        if (await dbContext.Subjects.AnyAsync())
        {
            return;
        }

        var subject = new Subject
        {
            Name = "Fisiologia Cardiovascular",
            Period = 5,
            Color = "#2DD4BF",
            Professor = "Prof. Mariana Alves",
            Description = "Materia base para as telas de materias, tarefas, resumos e flashcards."
        };

        var task = new StudyTask
        {
            Subject = subject,
            Title = "Ler capitulo 12 - Sistema Cardiovascular",
            DueDate = DateTime.UtcNow.Date.AddDays(1),
            Type = TaskType.Reading,
            Priority = TaskPriority.High,
            Completed = false
        };

        var summary = new Summary
        {
            Subject = subject,
            Title = "Sistema Cardiovascular - Fisiologia do Coracao",
            Excerpt = "Resumo introdutorio sobre ciclo cardiaco e debito cardiaco.",
            Content = "O coracao funciona como uma bomba muscular responsavel por manter o fluxo sanguineo.",
            Tags = "cardiaco,fisiologia,anatomia",
            Template = "Patologia Geral"
        };

        var deck = new FlashcardDeck
        {
            Subject = subject,
            Name = "Fisiologia Cardiovascular",
            Description = "Deck inicial para revisao rapida.",
            MasteryLevel = 72,
            LastStudiedAt = DateTime.UtcNow.AddHours(-2)
        };

        var card = new Flashcard
        {
            Deck = deck,
            Front = "O que determina o debito cardiaco?",
            Back = "Frequencia cardiaca multiplicada pelo volume sistolico.",
            Hint = "Pense na formula DC = FC x VS.",
            IsNew = false,
            NextReviewAt = DateTime.UtcNow.AddDays(1)
        };

        var calendarEvent = new CalendarEvent
        {
            Subject = subject,
            Title = "Prova de Fisiologia",
            StartsAt = DateTime.UtcNow.Date.AddDays(7).AddHours(8),
            EndsAt = DateTime.UtcNow.Date.AddDays(7).AddHours(10),
            Type = CalendarEventType.Exam,
            Color = "#EF4444",
            Location = "Sala 302"
        };

        await dbContext.Subjects.AddAsync(subject);
        await dbContext.Tasks.AddAsync(task);
        await dbContext.Summaries.AddAsync(summary);
        await dbContext.Decks.AddAsync(deck);
        await dbContext.Flashcards.AddAsync(card);
        await dbContext.Events.AddAsync(calendarEvent);
        await dbContext.SaveChangesAsync();
    }
}
