export default async function Login({searchParams}:{searchParams:Promise<{error?:string;mode?:string}>}) {
  const{error,mode}=await searchParams;const registering=mode==="register";
  return <main><form action={registering?"/api/register":"/api/login"} method="post" className="card">
    <div><p className="eyebrow">Learning Log</p><h2>{registering?"Create your account":"Welcome back"}</h2><p className="subtitle">{registering?"Start capturing and revising what you learn.":"Sign in to your learning dashboard."}</p></div>
    <input name="username" placeholder="Username" minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required autoFocus />
    <input name="password" type="password" placeholder="Password (at least 10 characters)" minLength={10} required />
    {error&&<p className="error">{error==="exists"?"That username is already taken.":error==="validation"?"Use 3–24 letters, numbers, or underscores and a password of at least 10 characters.":"The username or password is incorrect."}</p>}
    <button type="submit">{registering?"Create account":"Sign in"}</button>
    <a className="auth-switch" href={registering?"/login":"/login?mode=register"}>{registering?"Already registered? Sign in":"New here? Create an account"}</a>
  </form></main>;
}
