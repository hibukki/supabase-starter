import { useEffect, useState } from 'react'
import { supabase } from './lib/supabaseClient'

type Post = { id: number; title: string; body: string }

export default function App() {
  const [posts, setPosts] = useState<Post[]>([])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
  useEffect(() => {
    getPublishedPosts()
  }, [])

  async function getPublishedPosts() {
    const { data, error } = await supabase
      .from('posts')
      .select('id, title, body')
      .eq('published', true)
      .order('created_at', { ascending: false })
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setPosts(data)
  }

  return (
    <main>
      <h1>supabase-starter</h1>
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
