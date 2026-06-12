const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Insert Progress Tab Button
const progressBtnStr = `
          <button 
            onClick={() => setActiveTab("progress")}
            className={\`flex items-center space-x-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all \${
              activeTab === "progress" 
                ? "bg-[#111] border border-blue-500/20 text-blue-400 transition-colors font-medium cursor-default" 
                : "text-zinc-500 hover:bg-[#111] border border-transparent"
            }\`}
          >
            <Activity className="h-5 w-5" />
            <span>Progress & Milestones</span>
          </button>
        </nav>
`;
code = code.replace(/<\/nav>/, progressBtnStr);

const progressRenderStr = `
            {/* PROGRESS VIEW */}
            {activeTab === "progress" && (
              <motion.div 
                key="progress"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 flex flex-col h-full overflow-y-auto custom-scrollbar"
              >
                <div>
                  <h2 className="text-2xl font-bold font-display text-zinc-200 flex items-center space-x-2">
                    <Activity className="h-6 w-6 text-blue-500" />
                    <span>Your Learning Progress</span>
                  </h2>
                  <p className="text-zinc-500 mt-1">
                    Track features you've explored and hit milestones to unlock your next steps.
                  </p>
                </div>

                {!isAuthenticated ? (
                  <div className="bg-[#111] border border-zinc-800 p-8 rounded-3xl text-center">
                    <p className="text-zinc-500 mb-4">You need to sign in to track progress.</p>
                    <button onClick={loginWithGoogle} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold">Login with Google</button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-5xl">
                    <div className="bg-[#111] border border-zinc-800 p-6 rounded-3xl flex flex-col">
                      <h3 className="text-xl font-bold font-display text-zinc-200 mb-4 items-center flex gap-2">
                        <Layers className="h-5 w-5 text-blue-500"/> Features Explored
                      </h3>
                      <div className="flex flex-wrap gap-2 mb-4">
                        {userProgress?.featuresUsed && userProgress.featuresUsed.length > 0 ? (
                           userProgress.featuresUsed.map(f => (
                             <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full text-xs font-mono font-bold">{f}</span>
                           ))
                        ) : (
                          <span className="text-zinc-600 text-xs">No features used yet. Start exploring!</span>
                        )}
                      </div>
                    </div>

                    <div className="bg-[#111] border border-blue-500/20 p-6 rounded-3xl flex flex-col">
                        <h3 className="text-sm font-bold font-mono tracking-widest text-zinc-500 uppercase mb-2">Next Steps</h3>
                        <p className="text-zinc-300 text-sm mb-4">To expand your Neo AdSys experience, we recommend trying out some of our core modules:</p>
                        <ul className="space-y-4 text-xs font-medium text-blue-400">
                          {!userProgress?.featuresUsed?.includes("Shared Notebook") && <li>→ Share a notebook with a peer</li>}
                          {!userProgress?.featuresUsed?.includes("Added Comment") && <li>→ Comment on a collaborative document</li>}
                          <li>→ Export a study helper to Google Sheets</li>
                        </ul>
                    </div>

                    <div className="bg-[#111] border border-purple-500/20 col-span-1 md:col-span-2 p-6 rounded-3xl flex items-center justify-between">
                       <div>
                         <h3 className="text-xl font-bold text-white mb-1">Total EXP</h3>
                         <p className="text-zinc-400 text-sm">Experience gained from interacting with Neo modules</p>
                       </div>
                       <div className="text-5xl font-black font-mono text-purple-400">{userProgress?.points || 0}</div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
`;
code = code.replace(/<\/AnimatePresence>/, progressRenderStr + '\n          </AnimatePresence>');

fs.writeFileSync('src/App.tsx', code);
