const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const collaborationJSX = `
                            </div>
                            
                            {/* COLLABORATION INJECTION */}
                            {!isEditingNotebook && (
                              <div className="mt-8 pt-6 border-t border-zinc-800">
                                <h3 className="text-sm font-bold text-white mb-4">Sharing & Collaboration</h3>
                                
                                {isAuthenticated && selectedNotebook.userId === auth.currentUser?.uid && (
                                  <div className="flex gap-2 mb-6">
                                    <input 
                                      type="email" 
                                      value={shareEmail} 
                                      onChange={(e) => setShareEmail(e.target.value)} 
                                      placeholder="Email to share with..."
                                      className="flex-1 bg-[#050505] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                                    />
                                    <button 
                                      onClick={handleShareNotebook}
                                      className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors"
                                    >
                                      Share Notebook
                                    </button>
                                  </div>
                                )}
                                
                                {selectedNotebook.sharedWith && selectedNotebook.sharedWith.length > 0 && (
                                  <div className="mb-6">
                                    <p className="text-xs text-zinc-500 mb-2">Shared with:</p>
                                    <div className="flex flex-wrap gap-2">
                                      {selectedNotebook.sharedWith.map(email => (
                                         <span key={email} className="bg-zinc-800 px-2 py-1 rounded text-[10px] text-zinc-300 font-mono">
                                           {email}
                                         </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                
                                <div className="space-y-4">
                                  <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Comments</h4>
                                  {notebookComments.map((comment) => (
                                    <div key={comment.id} className="bg-[#050505] border border-zinc-800 p-3 rounded-xl">
                                      <div className="flex justify-between items-center mb-1">
                                        <span className="text-xs font-bold text-blue-400">{comment.userEmail}</span>
                                        <span className="text-[10px] font-mono text-zinc-500">{new Date(comment.createdAt).toLocaleDateString()}</span>
                                      </div>
                                      <p className="text-sm text-zinc-300 leading-relaxed">{comment.text}</p>
                                    </div>
                                  ))}
                                  
                                  {isAuthenticated && (
                                    <div className="flex gap-2 mt-4">
                                      <input 
                                        type="text" 
                                        value={newCommentText} 
                                        onChange={(e) => setNewCommentText(e.target.value)} 
                                        placeholder="Add a comment..."
                                        className="flex-1 bg-[#050505] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                                      />
                                      <button 
                                        onClick={handleAddComment}
                                        className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors"
                                      >
                                        Post
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
`;

code = code.replace(
  '                              <ReactMarkdown>{selectedNotebook.content}</ReactMarkdown>\n                            </div>',
  '                              <ReactMarkdown>{selectedNotebook.content}</ReactMarkdown>\n' + collaborationJSX
);

fs.writeFileSync('src/App.tsx', code);
