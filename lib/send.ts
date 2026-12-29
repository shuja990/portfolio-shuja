/** Sends a message to Shuja's inbox. Used by the contact form and by the machine, after the visitor pressed Yes. */
export async function send(mail: { name?: string; email: string; subject: string; message: string }): Promise<boolean> {
  const form = process.env.NEXT_PUBLIC_FORMSPREE_ID
  if (!form) return false
  try {
    const res = await fetch(`https://formspree.io/f/${form}`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(mail),
    })
    return res.ok
  } catch {
    return false
  }
}
