vanilla JS only, no dependencies

keep it simple stupid

don't modify external files aside of the main code files except explicitly stated

don't add config options, docs, or files unless explicitly asked

when a request is ambiguous, ask which button, page, or behavior is meant before editing

preserve existing animations and layout; diagnose the cause instead of patching symptoms

respect existing values and manual edits, don't reset them to defaults

check the code: is it good? understandable? well organized? maintainable?

follow existing code guidelines, use camelCase for functions

group related helpers inside a parent function when they belong to one feature, e.g. createAuto() owns its speeds, syllable counting, and timer

keep verification quick, don't wander for minutes on throwaway tests when the change takes seconds; node --check is usually enough
