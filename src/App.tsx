import { useEffect, useState } from 'react'
import type { JwtPayload } from '@supabase/supabase-js'
import type { Tables } from './database.types'
import { supabase } from './lib/supabaseClient'

export default function App() {
  const [claims, setClaims] = useState<JwtPayload | null>(null)
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null)

  // https://github.com/supabase/supabase/blob/master/examples/auth/quickstarts/react/src/App.jsx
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
    setAuthErrorMessage(error?.message ?? null)
  }

  const userId = claims?.sub ?? null

  return (
    <main>
      <h1>supabase-starter</h1>
      {authErrorMessage && <p role="alert">{authErrorMessage}</p>}
      {claims ? (
        <p>
          Signed in as {claims.email} <button onClick={signOut}>Sign out</button>
        </p>
      ) : (
        <AuthForm />
      )}
      {/* https://react.dev/learn/you-might-not-need-an-effect#resetting-all-state-when-a-prop-changes */}
      <Posts key={userId ?? 'anon'} userId={userId} />
    </main>
  )
}

// Why controlled inputs: React resets uncontrolled fields after a form action, also when it shows an error.
// https://react.dev/reference/react-dom/components/form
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
    // No session means the project requires email confirmation: https://supabase.com/docs/guides/auth/passwords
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
      <button>Sign in</button>
      <button formAction={signUp}>Sign up</button>
      {message && <p role="alert">{message}</p>}
    </form>
  )
}

function Posts({ userId }: { userId: string | null }) {
  const [posts, setPosts] = useState<Tables<'posts'>[]>([])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function loadPosts() {
    const { data, error } = await supabase.from('posts').select().order('created_at', { ascending: false })
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setErrorMessage(null)
    setPosts(data)
  }

  useEffect(() => {
    loadPosts()
  }, [])

  async function publish(postId: number) {
    // .single(): RLS skips rows silently, so 0 updated rows becomes an error
    const { error } = await supabase.from('posts').update({ published: true }).eq('id', postId).select().single()
    if (error) {
      setErrorMessage(error.message)
      return
    }
    await loadPosts()
  }

  const publishedPosts = posts.filter((post) => post.published)
  const myDrafts = posts.filter((post) => !post.published && post.author_id === userId)

  return (
    <>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {userId && (
        <>
          <NewPostForm onCreated={loadPosts} />
          <h2>My drafts</h2>
          <ul>
            {myDrafts.map((post) => (
              <li key={post.id}>
                <strong>{post.title}</strong> {post.body} <button onClick={() => publish(post.id)}>Publish</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>Published</h2>
      <ul>
        {publishedPosts.map((post) => (
          <li key={post.id}>
            <strong>{post.title}</strong> {post.body}
          </li>
        ))}
      </ul>
    </>
  )
}

function NewPostForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function createDraft() {
    const { error } = await supabase.from('posts').insert({ title, body })
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setErrorMessage(null)
    setTitle('')
    setBody('')
    await onCreated()
  }

  return (
    <form action={createDraft}>
      <h2>New draft</h2>
      <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      <textarea placeholder="Body" value={body} onChange={(e) => setBody(e.target.value)} />
      <button>Save draft</button>
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </form>
  )
}
