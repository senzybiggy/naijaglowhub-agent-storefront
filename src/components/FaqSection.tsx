import { faqEntries } from '../data/store'

export default function FaqSection() {
  return (
    <section className="faq" aria-labelledby="faq-heading">
      <h2 id="faq-heading">Good to know</h2>
      <div className="faq-list">
        {faqEntries.map((entry) => (
          <article key={entry.id} className="faq-item">
            <h3>{entry.question}</h3>
            <p>{entry.answer}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
