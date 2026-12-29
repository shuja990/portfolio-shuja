"use client"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { isCalm } from "@/lib/device"

/** The real product: a picture, or a silent recording that plays only while it is on the screen. */
export function Shot({ name, alt, video }: { name: string; alt: string; video?: boolean }) {
  return <div className="shot">{video ? <Clip name={name} alt={alt} /> : <Image src={`/work/${name}.webp`} alt={alt} width={1280} height={800} sizes="(max-width: 899px) 92vw, 50vw" />}</div>
}

function Clip({ name, alt }: { name: string; alt: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const stopped = useRef(false)
  useEffect(() => {
    const v = video.current
    if (!v) return
    stopped.current = isCalm()
    const eye = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !stopped.current) void v.play().catch(() => {})
      else v.pause()
    }, { threshold: 0.4 })
    eye.observe(v)
    return () => eye.disconnect()
  }, [])
  return (
    <>
      <video ref={video} src={`/work/${name}.mp4`} poster={`/work/${name}.webp`} width={1600} height={1000} muted loop playsInline preload="none" aria-label={`Screen recording. ${alt}`} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button onClick={() => {
        const v = video.current
        stopped.current = playing
        if (playing) v?.pause()
        else void v?.play()
      }}>{playing ? "Pause" : "Play"}</button>
    </>
  )
}
