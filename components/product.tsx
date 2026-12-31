"use client"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { Stand } from "@/components/stand"
import { isCalm } from "@/lib/device"

/**
 * Where a product stands in 3D. The real picture or recording is always in the
 * page: it is what the 3D screen shows, and what is left when there is no 3D.
 */
export function Product({ name, alt, video }: { name: string; alt: string; video?: boolean }) {
  const clip = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const stopped = useRef(false)
  useEffect(() => {
    const v = clip.current
    if (!v) return
    stopped.current = isCalm()
    const eye = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !stopped.current) void v.play().catch(() => {})
      else v.pause()
    }, { threshold: 0.3 })
    eye.observe(v)
    return () => eye.disconnect()
  }, [])
  if (!video) return <Stand app={name} front={<Image src={`/work/${name}.webp`} alt={alt} width={1600} height={1000} sizes="(max-width: 899px) 92vw, 60vw" />} />
  return (
    <Stand app={name} front={
          <video ref={clip} src={`/work/${name}.mp4`} poster={`/work/${name}.webp`} width={1600} height={1000} muted loop playsInline preload="none" aria-label={`Screen recording. ${alt}`} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
    }>
          <button className="pause" onClick={() => {
            const v = clip.current
            stopped.current = playing
            if (playing) v?.pause()
            else void v?.play()
          }}>{playing ? "Pause the recording" : "Play the recording"}</button>
    </Stand>
  )
}
