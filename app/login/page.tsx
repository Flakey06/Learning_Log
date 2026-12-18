const errorMessages:Record<string,string>={
  exists:"That username is already taken.",
  validation:"Use 3–24 letters, numbers, or underscores and a password of at least 10 characters.",
  invalid:"The username or password is incorrect.",
  db_config:"MongoDB is not configured. Add MONGODB_URI to the server environment and redeploy.",
  db_auth:"MongoDB rejected the database username or password. Check MONGODB_URI and redeploy.",
  db_dns:"The MongoDB cluster address could not be found. Check the hostname in MONGODB_URI.",
  db_unreachable:"MongoDB could not be reached. Check Atlas Network Access and allow the deployment to connect.",
  db_tls:"A secure connection to MongoDB failed. Check the Atlas connection string and TLS settings.",
  server:"An unexpected server error occurred. Check the Vercel function logs for details.",
};

export default async function Login({searchParams}:{searchParams:Promise<{error?:string;mode?:string}>}) {
  const{error,mode}=await searchParams;const registering=mode==="register";
  return <main><form action={registering?"/api/register":"/api/login"} method="post" className="card">
    <div><p className="eyebrow">Learning Log</p><h2>{registering?"Create your account":"Welcome back"}</h2><p className="subtitle">{registering?"Start capturing and revising what you learn.":"Sign in to your learning dashboard."}</p></div>
    <input name="username" placeholder="Username" minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required autoFocus />
    <input name="password" type="password" placeholder="Password (at least 10 characters)" minLength={10} required />
    {error&&<p className="error">{errorMessages[error]??errorMessages.server}</p>}
    <button type="submit">{registering?"Create account":"Sign in"}</button>
    <a className="auth-switch" href={registering?"/login":"/login?mode=register"}>{registering?"Already registered? Sign in":"New here? Create an account"}</a>
  </form></main>;
}
