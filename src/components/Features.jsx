import { useEffect, useState } from 'react'

const icons = ['⚡', '🎨', '📱']

function Features() {
  const [features, setFeatures] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('https://lurfaaodohuccazclsac.supabase.co/storage/v1/object/public/Json/db.json')
      .then(res => res.json())
      .then(data => {
        setFeatures(data)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  return (
    <section className="features container">
      <h2 className="features-title">Why Choose Us</h2>
      {loading ? (
        <p className="features-loading">Loading...</p>
      ) : (
        <div className="features-grid">
          {features.map((item, i) => (
            <div className="feature-card" key={item.id}>
              <div className="feature-icon">{icons[i]}</div>
              <h3 className="feature-card-title">{item.title}</h3>
              <p className="feature-card-desc">{item.desc}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default Features
