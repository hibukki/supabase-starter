import { useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'
import type { JwtPayload } from '@supabase/supabase-js'
import type { Tables } from './database.types'
import { supabase } from './lib/supabaseClient'

export default function App() { // https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
  const [posts, setPosts] = useState<Tables<'posts'>[]>([])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [claims, setClaims] = useState<JwtPayload | null>(null)
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null)
  const [signOutErrorMessage, setSignOutErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    getPublishedPosts()
  }, [])

  // https://github.com/supabase/supabase/blob/ea17efb5890ea6496505a9ed57cf774b2f51032d/examples/auth/quickstarts/react/src/App.jsx
  useEffect(() => {
    const loadClaims = async () => {
      const { data, error } = await supabase.auth.getClaims()
      setAuthErrorMessage(error?.message ?? null)
      setClaims(data?.claims ?? null)
    }
    loadClaims()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadClaims()
    })
    return () => subscription.unsubscribe()
  }, [])

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    setSignOutErrorMessage(error?.message ?? null)
  }

  async function getPublishedPosts() {
    const { data, error } = await supabase
      .from('posts')
      .select()
      .eq('published', true)
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setPosts(data)
  }

  return (
    <main>
      <h1>supabase-starter</h1>
      {authErrorMessage && <p role="alert">{authErrorMessage}</p>}
      {signOutErrorMessage && <p role="alert">{signOutErrorMessage}</p>}
      {claims ? (
        <p>
          Signed in as {claims.email} <button onClick={signOut}>Sign out</button>
        </p>
      ) : (
        <AuthForm />
      )}
      {errorMessage && <p role="alert">{errorMessage}</p>}
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <strong>{post.title}</strong> {post.body}
          </li>
        ))}
      </ul>
    </main>
  )
}

function AuthForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  async function signIn() {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setMessage(error?.message ?? null)
  }

  async function signUp() {
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) {
      setMessage(error.message)
      return
    }
    setMessage(data.session ? null : 'Check your email to confirm your account.')
  }

  return (
    <form action={signIn}>
      <input
        type="email"
        autoComplete="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <input
        type="password"
        autoComplete="current-password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <AuthButtons signUp={signUp} />
      {message && <p role="alert">{message}</p>}
    </form>
  )
}

function AuthButtons({ signUp }: { signUp: () => Promise<void> }) { // https://react.dev/reference/react-dom/hooks/useFormStatus
  const { pending } = useFormStatus()
  return (
    <>
      <button disabled={pending}>Sign in</button>
      <button formAction={signUp} disabled={pending}>
        Sign up
      </button>
    </>
  )
}
