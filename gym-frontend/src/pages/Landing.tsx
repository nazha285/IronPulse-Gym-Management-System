import { Link } from 'react-router'
import { homeFor, useAuth } from '../AuthContext'
import heroImage from '../assets/ironpulse-hero.png'
import Icon, { type IconName } from '../components/Icon'
import { Brand } from '../components/ui'

const features: { title: string; text: string; icon: IconName; tone: string }[] = [
  { title: 'Member experience', text: 'Progress, goals, rewards and digital membership.', icon: 'star', tone: 'pink' },
  { title: 'Coaching', text: 'Sessions, schedules, clients and ratings.', icon: 'dumbbell', tone: 'yellow' },
  { title: 'Smart access', text: 'QR check-in and gender-specific access hours.', icon: 'scan', tone: 'green' },
  { title: 'Insights', text: 'Occupancy, retention and gym performance.', icon: 'chart', tone: 'purple' },
]

export default function Landing() {
  const { user } = useAuth()

  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand subtitle="Fitness Club" />
        <nav className="landing-links">
          {user ? (
            <Link to={homeFor(user.role)} className="btn">
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn ghost">
                Login
              </Link>
              <Link to="/register" className="btn">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </header>

      <section className="landing-hero">
        <div className="landing-copy">
          <span className="tag">TRAIN WITH PURPOSE. MANAGE WITH POWER.</span>
          <h1>
            Built for the ones who <em>show up</em>
          </h1>
          <p>A connected fitness experience for members, trainers and the people who keep the gym moving.</p>
          <div className="landing-cta">
            {user ? (
              <Link to={homeFor(user.role)} className="btn">
                Go to dashboard <Icon name="arrowRight" size={16} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn">
                  Login <Icon name="arrowRight" size={16} />
                </Link>
                <Link to="/register" className="btn ghost">
                  Join as a member
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="hero-photo" style={{ backgroundImage: `url(${heroImage})` }} />
      </section>

      <section className="features">
        {features.map((f) => (
          <div key={f.title} className={`feature ${f.tone}`}>
            <span className="ico">
              <Icon name={f.icon} size={20} />
            </span>
            <div>
              <b>{f.title}</b>
              <span>{f.text}</span>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
