export function serializePost(post, viewerId) {
  const item = typeof post.toObject === 'function' ? post.toObject() : post;
  const likes = item.likes || [];
  const bookmarks = item.bookmarks || [];
  return {
    ...item,
    likesCount: likes.length,
    viewerLiked: likes.some((id) => String(id?._id || id) === String(viewerId)),
    viewerBookmarked: bookmarks.some((id) => String(id?._id || id) === String(viewerId)),
    likes: undefined,
    bookmarks: undefined
  };
}
