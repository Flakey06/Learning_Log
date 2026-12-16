export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <main><form action="/api/login" method="post" className="card">
    <div><p className="eyebrow">Learning Log</p><h2>Open your dashboard</h2><p className="subtitle">Enter your private dashboard password.</p></div>
    <input name="password" type="password" placeholder="Password" required autoFocus />
    {error && <p className="error">That password is not correct.</p>}
    <button type="submit">Continue</button>
  </form></main>;
}
