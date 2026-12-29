import Image from "next/image"
import { AskMachine } from "@/components/ask"
import { Shot } from "@/components/clip"
import { ContactForm } from "@/components/contact-form"
import { Flow } from "@/components/flow"
import { Rail } from "@/components/rail"
import { jobs, studied, toolbox } from "@/content/cv"
import { earlier, more, sites, work } from "@/content/projects"
import { site } from "@/content/site"

export default function Page() {
  return (
    <>
      <a className="skip" href="#work">Skip to the work</a>
      <header className="top">
        <a href="#main" className="name">{site.name}</a>
        <nav aria-label="Page">
          <a href="#work">Work</a>
          <a href="#experience">Experience</a>
          <a href="#skills">Skills</a>
          <a href="#contact">Contact</a>
          <a href={site.cv}>CV</a>
        </nav>
      </header>

      <main id="main">
        <Rail />
        <AskMachine>
          <div className="intro">
            <h1>I build web products and the AI agents inside them</h1>
            <p className="lead">Shuja Ali, full-stack and AI engineer. Now Senior Product Engineer at Bitsol Technologies, before that technical lead at Ropstam Solutions.</p>
          </div>
        </AskMachine>

        <section id="work" className="work" aria-labelledby="work-title">
          <h2 id="work-title">Products I built</h2>
          {work.map((w) => (
            <article key={w.id} id={w.id}>
              <div className="picture">
                <Shot name={w.id} alt={w.alt} video={w.video} />
                {w.steps && <Flow steps={w.steps} />}
              </div>
              <i data-rail />
              <div className="words">
                <h3>{w.name}</h3>
                <p className="line">{w.line}</p>
                {w.about.map((a) => <p key={a}>{a}</p>)}
                <p className="stack">{w.stack}</p>
                <p className="go">{w.links.map(([label, url], i) => <a key={url} className={i || w.links.length < 2 ? undefined : "button"} href={url} aria-label={`${label}: ${w.name}`}>{label}</a>)}</p>
              </div>
            </article>
          ))}
        </section>

        <section className="more" aria-label="More projects">
          <i data-rail />
          {more.map((p) => (
            <div key={p.name}>
              <h3>{p.name}</h3>
              <p>{p.about}</p>
              {p.link && <p><a href={p.link[1]} aria-label={`${p.link[0]}: ${p.name}`}>{p.link[0]}</a></p>}
            </div>
          ))}
        </section>

        <section className="sites" aria-labelledby="sites-title">
          <i data-rail />
            <h2 id="sites-title">Websites and apps, for clients and for practice</h2>
            <ul>
              {sites.map(([file, name, what, url]) => (
                <li key={file}>
                  <a href={url}>
                    <Image src={`/work/${file}.webp`} alt="" width={880} height={550} sizes="(max-width: 899px) 46vw, 24vw" />
                    <strong>{name}</strong>
                    <span>{what}</span>
                  </a>
                </li>
              ))}
            </ul>
            <details>
              <summary>Show {earlier.length} more</summary>
              <ul className="names">{earlier.map(([name, what, url]) => <li key={name}>{url ? <a href={url}>{name}</a> : <b>{name}</b>}<span>{what}</span></li>)}</ul>
            </details>
        </section>

        <section id="experience" className="experience" aria-labelledby="experience-title">
          <div className="me">
            <h2 id="experience-title">Experience</h2>
            <Image src="/work/shuja.webp" alt="Shuja Ali" width={400} height={500} sizes="(max-width: 899px) 40vw, 24vw" />
          </div>
          <div className="jobs">
            <i data-rail />
            <ol>
              {jobs.map((j) => (
                <li key={j.job}>
                  <h3>{j.job}</h3>
                  <p className="where">{j.where}, {j.when}</p>
                  <ul>{j.did.map((d) => <li key={d}>{d}</li>)}</ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="skills" className="skills" aria-labelledby="skills-title">
          <div>
            <h2 id="skills-title">Skills</h2>
            <a className="button" href={site.cv} download="Shuja-Ali-CV.pdf">Download CV</a>
          </div>
          <i data-rail />
          <dl>
            {toolbox.map(([name, list]) => <div key={name}><dt>{name}</dt><dd>{list}</dd></div>)}
            <div><dt>Education</dt><dd>{studied.map((s) => <span key={s}>{s}</span>)}</dd></div>
          </dl>
        </section>

        <section id="contact" className="contact" aria-labelledby="contact-title">
          <div>
            <h2 id="contact-title">Tell me what you need built</h2>
            <p className="ways">
              <a href={`mailto:${site.email}`}>{site.email}</a>
              <a href={site.linkedin}>LinkedIn</a>
              <a href={site.github}>GitHub</a>
            </p>
          </div>
          <i data-rail />
          <ContactForm />
        </section>
      </main>
    </>
  )
}
