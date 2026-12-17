# File Lock Negotiation Protocol (On-Demand)

File locking is handled **automatically inside the server** whenever any agent calls `write_file`, `edit_file`, `change_lines`, `delete_file`, or `move_file`. No manual lock tools are needed.

## When a File Is Locked by Another Agent
- You receive a natural-language message naming **who** holds the lock and **why**.
- The holder automatically receives a message asking when they will be free.
- **Do NOT force-overwrite the file.** Switch to another independent task until they reply or the lock clears.

## When You Receive a Lock Request
- Finish your current edit quickly and reply with an ETA via `team_message(to="<requester>", text="...")`.
- Locks auto-expire after their TTL and auto-release when your session ends.
