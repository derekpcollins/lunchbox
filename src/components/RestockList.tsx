import type { Food } from '../domain/types'

interface Props {
  foods: Food[]
  onRestock: (foodId: string) => void
}

export function RestockList({ foods, onRestock }: Props) {
  if (foods.length === 0) return null
  return (
    <section className="box restock" aria-labelledby="restock-title">
      <h2 className="box-title" id="restock-title">
        Out of stock
      </h2>
      {foods.map((food) => (
        <div className="restock-row" key={food.id}>
          <span>{food.name}</span>
          <button type="button" className="link-button" onClick={() => onRestock(food.id)}>
            Back in stock
          </button>
        </div>
      ))}
    </section>
  )
}
