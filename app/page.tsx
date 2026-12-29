import Image from "next/image"
import { AskAgent } from "@/components/ask"
import { ContactForm } from "@/components/contact-form"
import { Product } from "@/components/product"
import { Stage } from "@/components/stage"
import { AskLeaflet, FillForm, FindSlow, PayTwice, ReviewCode, TwoEditors } from "@/components/try"
import { courses, degree, jobs, someExperience, toolbox } from "@/content/cv"
import { earlier, more, sites, work } from "@/content/projects"
import { site } from "@/content/site"

/** Something to try for each job, in the order of the CV. */
const tries = [AskLeaflet, FindSlow, TwoEditors, PayTwice]
const [review, forms, thisSite] = more
const rows = [sites.slice(0, 4), sites.slice(4)]

export default function Page() {
  return (
    <>
      <a className="skip" href="#work">Skip to the work</a>
      <header className="top">
        <a href="#main" className="name">{site.name}</a>
        <nav aria-label="Page">
          <a href="#work">Work</a>
          <a href="#skills">Skills</a>
          <a href="#experience">Experience</a>
          <a href="#education">Education</a>
          <a href="#contact">Contact</a>
          <a href={site.cv}>CV</a>
        </nav>
      </header>

      <main id="main">
        <Stage />
        <AskAgent>
          <div className="intro">
            <h1>I build web products and the AI agents inside them</h1>
            <p className="lead">Shuja Ali, full-stack and AI engineer. Now Senior Product Engineer at Bitsol Technologies, before that technical lead at Ropstam Solutions.</p>
          </div>
        </AskAgent>

        <section id="work" className="work" aria-labelledby="work-title">
          <h2 id="work-title">Products I built</h2>
          {work.map((w) => (
            <article key={w.id} id={w.id} data-scene>
              <div className="pin">
                <Product name={w.id} alt={w.alt} video={w.video} />
                <div className="words">
                  <h3>{w.name}</h3>
                  <p className="line">{w.line}</p>
                  <ol className="parts">
                    {w.parts.map((p, i) => <li key={p.name} data-part={i} data-tone={p.tone}><strong>{p.name}</strong><p>{p.text}</p></li>)}
                  </ol>
                  <p className="stack">{w.stack}</p>
                  <p className="go">{w.links.map(([label, url], i) => <a key={url} className={i || w.links.length < 2 ? undefined : "button"} href={url} aria-label={`${label}: ${w.name}`}>{label}</a>)}</p>
                </div>
              </div>
            </article>
          ))}
        </section>

        <section className="more" aria-label="More projects">
          {[review, forms].map((p, i) => {
            const Demo = [ReviewCode, FillForm][i]
            return (
              <div key={p.name}>
                <h3>{p.name}</h3>
                <p>{p.about} {p.link && <a href={p.link[1]} aria-label={`${p.link[0]}: ${p.name}`}>{p.link[0]}</a>}</p>
                <Demo />
              </div>
            )
          })}
        </section>

        <section id="skills" className="skills" aria-labelledby="skills-title" data-scene>
          <h2 id="skills-title">Skills, from the screen down to the servers</h2>
          <div className="pin">
            <div className="slot" data-app="skills" aria-hidden="true" />
            <div className="groups">
              <dl>{toolbox.map((g, i) => <div key={g.name} data-part={i} data-tone={g.tone}><dt>{g.name}</dt><dd>{g.list.join(", ")}</dd></div>)}</dl>
              <p><b>Some experience with</b> {someExperience}</p>
              <a className="button" href={site.cv} download="Shuja-Ali-CV.pdf">Download CV</a>
            </div>
          </div>
        </section>

        <section id="experience" className="experience" aria-labelledby="experience-title">
          <header>
            <h2 id="experience-title">Jobs, with something to try from each</h2>
            <Image src="/work/shuja.webp" alt="Shuja Ali" width={400} height={500} sizes="(max-width: 899px) 34vw, 16vw" />
          </header>
          <ol className="jobs">
            {jobs.map((j, i) => {
              const Demo = tries[i]
              return (
                <li key={j.job}>
                  <p className="year" aria-hidden="true">{j.from}</p>
                  <div className="job-words">
                    <h3>{j.job}</h3>
                    <p className="where">{j.where}, {j.when}</p>
                    <ul>{j.did.map((d) => <li key={d}>{d}</li>)}</ul>
                    {!Demo && <p className="next"><a href="#sites">See some of them</a></p>}
                  </div>
                  {Demo && <Demo />}
                </li>
              )
            })}
          </ol>
        </section>

        <section id="education" className="education" aria-labelledby="education-title">
          <h2 id="education-title">Education</h2>
          <div className="degree">
            <p className="year" aria-hidden="true">{degree.from}</p>
            <div>
              <h3>{degree.name}</h3>
              <p>{degree.where}, {degree.when}</p>
            </div>
          </div>
          <ul className="courses">{courses.map(([name, where]) => <li key={name}><strong>{name}</strong>{where}</li>)}</ul>
        </section>

        <section id="sites" className="sites" aria-labelledby="sites-title">
          <h2 id="sites-title">Websites and apps, for clients and for practice</h2>
          {rows.map((row, r) => (
            <ul key={r} className="row">
              {row.map(([file, name, what, url]) => (
                <li key={file}>
                  <a href={url}>
                    <Image src={`/work/${file}.webp`} alt="" width={1600} height={1000} sizes="(max-width: 899px) 74vw, 34vw" />
                    <strong>{name}</strong>
                    <span>{what}</span>
                  </a>
                </li>
              ))}
            </ul>
          ))}
          <details>
            <summary>Show {earlier.length} more</summary>
            <ul className="names">{earlier.map(([name, what, url]) => <li key={name}>{url ? <a href={url}>{name}</a> : <b>{name}</b>}<span>{what}</span></li>)}</ul>
          </details>
        </section>

        <section id="contact" className="contact" aria-labelledby="contact-title" data-scene>
          <div className="side">
            <h2 id="contact-title">Tell me what you need built</h2>
            <div className="slot" data-app="idea" aria-hidden="true" />
          </div>
          <div>
            <ContactForm />
            <p className="ways">
              <a href={`mailto:${site.email}`}>{site.email}</a>
              <a href={site.linkedin}>LinkedIn</a>
              <a href={site.github}>GitHub</a>
              <a href={thisSite.link![1]}>Code of this site</a>
            </p>
          </div>
        </section>
      </main>
    </>
  )
}
