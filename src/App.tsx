// Auth state: https://github.com/supabase/supabase/blob/master/examples/auth/quickstarts/react/src/App.jsx
// Email + password: https://supabase.com/docs/guides/auth/passwords
import { useEffect, useState, type FormEvent } from 'react'
import type { JwtPayload } from '@supabase/supabase-js'
import type { Tables } from './database.types'
import { supabase } from './lib/supabaseClient'

export default function App() {
  const [claims, setClaims] = useState<JwtPayload | null>(null)

  useEffect(() => {
    const loadClaims = async () => {
      const { data, error } = await supabase.auth.getClaims()
      if (error) throw error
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

  return (
    <main>
      <h1>supabase-starter</h1>
      {claims ? (
        <p>
          Signed in as {claims.email} <button onClick={() => supabase.auth.signOut()}>Sign out</button>
        </p>
      ) : (
        <AuthForm />
      )}
      {/* Why key: refetch posts when the user changes */}
      <Posts key={claims?.sub ?? 'anon'} isSignedIn={claims !== null} />
    </main>
  )
}

function AuthForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
    const { error } =
      submitter.value === 'sign-up'
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password })
    setErrorMessage(error?.message ?? null)
  }

  return (
    <form onSubmit={handleSubmit}>
      <input type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input
        type="password"
        autoComplete="current-password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <button value="sign-in">Sign in</button>
      <button value="sign-up">Sign up</button>
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </form>
  )
}

function Posts({ isSignedIn }: { isSignedIn: boolean }) {
  const [posts, setPosts] = useState<Tables<'posts'>[]>([])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function loadPosts() {
    const { data, error } = await supabase.from('posts').select().order('created_at', { ascending: false })
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setPosts(data)
  }

  useEffect(() => {
    loadPosts()
  }, [])

  async function publish(postId: number) {
    const { error } = await supabase.from('posts').update({ published: true }).eq('id', postId)
    setErrorMessage(error?.message ?? null)
    await loadPosts()
  }

  const publishedPosts = posts.filter((post) => post.published)
  const myDrafts = posts.filter((post) => !post.published)

  return (
    <>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {isSignedIn && (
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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
    <form onSubmit={handleSubmit}>
      <h2>New draft</h2>
      <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      <textarea placeholder="Body" value={body} onChange={(e) => setBody(e.target.value)} />
      <button>Save draft</button>
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </form>
  )
}
