using System.Linq.Expressions;
using StudyBuddyHub.Domain.Entities;

namespace StudyBuddyHub.Domain.Interfaces;

public interface IBaseRepository<TEntity> where TEntity : BaseEntity
{
    IQueryable<TEntity> SelectContext();
    IQueryable<TEntity> SelectByCondition(Expression<Func<TEntity, bool>> expression);
    Task<IList<TEntity>> SelectAsync(params Expression<Func<TEntity, object>>[] includes);
    Task<TEntity?> SelectAsync(Guid id);
    Task SaveAsync(TEntity obj);
    Task InsertAsync(TEntity obj);
    Task InsertRangeAsync(IList<TEntity> obj);
    Task UpdateAsync(TEntity obj);
    Task UpdateRangeAsync(IList<TEntity> obj);
    Task DeleteAsync(Guid id);
    Task DeleteRangeAsync(IList<TEntity> obj);
    Task DisposeAsync();
}
