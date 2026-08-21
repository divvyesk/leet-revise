/**
 * Pattern taxonomy — 30 patterns.
 *
 * Derived from NeetCode's categories, with the ones that are actually two
 * distinct skills split apart (fixed vs variable sliding window, plain stack vs
 * monotonic stack, binary search vs binary search on answer).
 *
 * `prerequisites` is a real skill dependency, not just curriculum ordering: the
 * scheduler refuses to surface a pattern whose prerequisite is in `relearning`.
 * `tier` is a rough teaching order used to break ties in the new-problem feed.
 */
export const PATTERNS = [
  {
    slug: 'arrays-hashing',
    name: 'Arrays & Hashing',
    tier: 1,
    prerequisites: [],
    description:
      'Trade space for time with a hash map or set. The move is recognising that a nested loop is re-deriving something you could have stored on the first pass.',
    template: `counts = {}
for x in nums:
    counts[x] = counts.get(x, 0) + 1`,
  },
  {
    slug: 'prefix-sum',
    name: 'Prefix Sum',
    tier: 2,
    prerequisites: ['arrays-hashing'],
    description:
      'Precompute cumulative aggregates so any range query becomes O(1). Pairs with a hash map when you need "how many subarrays sum to k".',
    template: `prefix = [0]
for x in nums:
    prefix.append(prefix[-1] + x)
# sum(i..j) == prefix[j + 1] - prefix[i]`,
  },
  {
    slug: 'two-pointers',
    name: 'Two Pointers',
    tier: 1,
    prerequisites: ['arrays-hashing'],
    description:
      'Two indices moving toward each other over sorted or symmetric data. Each step must eliminate a whole class of candidates, which is what buys you the linear pass.',
    template: `l, r = 0, len(arr) - 1
while l < r:
    if condition(arr[l], arr[r]):
        l += 1
    else:
        r -= 1`,
  },
  {
    slug: 'fast-slow-pointers',
    name: 'Fast & Slow Pointers',
    tier: 2,
    prerequisites: ['two-pointers'],
    description:
      "Floyd's cycle detection. Two pointers at different speeds find a cycle, its entry point, or the midpoint without extra space.",
    template: `slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
    if slow is fast:
        break`,
  },
  {
    slug: 'sliding-window-fixed',
    name: 'Sliding Window (fixed size)',
    tier: 2,
    prerequisites: ['two-pointers'],
    description:
      'Window of constant width k. Add the entering element, remove the leaving one, never recompute the whole window.',
    template: `for r in range(len(arr)):
    add(arr[r])
    if r >= k:
        remove(arr[r - k])
    if r >= k - 1:
        record(window)`,
  },
  {
    slug: 'sliding-window-variable',
    name: 'Sliding Window (variable size)',
    tier: 3,
    prerequisites: ['sliding-window-fixed'],
    description:
      'Window grows on the right and shrinks on the left until it is valid again. The invariant you shrink on is the entire problem.',
    template: `l = 0
for r in range(len(arr)):
    add(arr[r])
    while not valid():
        remove(arr[l])
        l += 1
    best = max(best, r - l + 1)`,
  },
  {
    slug: 'stack',
    name: 'Stack',
    tier: 1,
    prerequisites: [],
    description:
      'LIFO bookkeeping for nesting, matching, and deferred evaluation. If the problem has structure that opens and closes, it is probably a stack.',
    template: `stack = []
for tok in tokens:
    if opens(tok):
        stack.append(tok)
    elif not stack or not matches(stack.pop(), tok):
        return False`,
  },
  {
    slug: 'monotonic-stack',
    name: 'Monotonic Stack',
    tier: 3,
    prerequisites: ['stack'],
    description:
      'A stack kept sorted, popped when the invariant breaks. Answers "next greater / previous smaller" in one pass. The pop is where the answer gets recorded.',
    template: `stack = []  # indices, values increasing
for i, x in enumerate(arr):
    while stack and arr[stack[-1]] > x:
        j = stack.pop()
        record(j, i)
    stack.append(i)`,
  },
  {
    slug: 'binary-search',
    name: 'Binary Search',
    tier: 2,
    prerequisites: ['arrays-hashing'],
    description:
      'Halve a sorted search space each step. Most of the difficulty is boundary handling and deciding which half provably cannot contain the answer.',
    template: `l, r = 0, len(arr) - 1
while l <= r:
    m = (l + r) // 2
    if arr[m] == target:
        return m
    if arr[m] < target:
        l = m + 1
    else:
        r = m - 1`,
  },
  {
    slug: 'binary-search-on-answer',
    name: 'Binary Search on Answer',
    tier: 3,
    prerequisites: ['binary-search'],
    description:
      'The array is not sorted — the answer space is. Guess a value, ask a monotonic feasibility question, discard half the range.',
    template: `l, r = min_possible, max_possible
while l < r:
    m = (l + r) // 2
    if feasible(m):
        r = m
    else:
        l = m + 1
return l`,
  },
  {
    slug: 'linked-list',
    name: 'Linked List',
    tier: 2,
    prerequisites: [],
    description:
      'Pointer surgery: reversal, merging, splicing. A dummy head and drawing the three-node window before you write anything removes most of the bugs.',
    template: `dummy = ListNode(0, head)
prev, cur = dummy, head
while cur:
    nxt = cur.next
    cur.next = prev
    prev, cur = cur, nxt`,
  },
  {
    slug: 'recursion',
    name: 'Recursion',
    tier: 2,
    prerequisites: [],
    description:
      'Define the answer for n in terms of smaller n, trust the recursive call, handle the base case. Prerequisite for trees, backtracking, and every top-down DP.',
    template: `def solve(state):
    if base_case(state):
        return base_value
    return combine(solve(smaller(state)))`,
  },
  {
    slug: 'tree-dfs',
    name: 'Tree DFS',
    tier: 3,
    prerequisites: ['recursion'],
    description:
      'Depth-first traversal where each node returns something to its parent. The hard part is choosing what the recursive call returns versus what it mutates.',
    template: `def dfs(node):
    if not node:
        return base
    left = dfs(node.left)
    right = dfs(node.right)
    return combine(node.val, left, right)`,
  },
  {
    slug: 'tree-bfs',
    name: 'Tree BFS',
    tier: 3,
    prerequisites: ['tree-dfs'],
    description:
      'Level-order traversal with a queue. Use it whenever the answer depends on depth: level sums, right-side view, shortest path in an unweighted tree.',
    template: `q = deque([root])
while q:
    for _ in range(len(q)):
        node = q.popleft()
        if node.left: q.append(node.left)
        if node.right: q.append(node.right)`,
  },
  {
    slug: 'bst',
    name: 'Binary Search Tree',
    tier: 3,
    prerequisites: ['tree-dfs'],
    description:
      'Exploit the ordering invariant instead of visiting every node. In-order traversal of a BST is sorted, which is the key to most BST problems.',
    template: `while node:
    if target < node.val:
        node = node.left
    elif target > node.val:
        node = node.right
    else:
        return node`,
  },
  {
    slug: 'trie',
    name: 'Trie',
    tier: 4,
    prerequisites: ['tree-dfs'],
    description:
      'Prefix tree over a character alphabet. Turns "does any word start with this" from a scan of the dictionary into a walk of length k.',
    template: `class Node:
    def __init__(self):
        self.children = {}
        self.is_word = False`,
  },
  {
    slug: 'heap-top-k',
    name: 'Heap / Top-K',
    tier: 3,
    prerequisites: ['arrays-hashing'],
    description:
      'A heap keeps the k best seen so far in O(log k) per element. Reach for it when you need extremes continuously rather than a full sort once.',
    template: `import heapq
heap = []
for x in nums:
    heapq.heappush(heap, x)
    if len(heap) > k:
        heapq.heappop(heap)`,
  },
  {
    slug: 'backtracking',
    name: 'Backtracking',
    tier: 4,
    prerequisites: ['recursion'],
    description:
      'Build a candidate incrementally, abandon it the moment it cannot lead to a solution, undo the choice on the way out. The undo is the pattern.',
    template: `def backtrack(path, choices):
    if is_solution(path):
        results.append(path[:])
        return
    for c in choices:
        path.append(c)
        backtrack(path, next_choices(c))
        path.pop()`,
  },
  {
    slug: 'graph-traversal',
    name: 'Graph DFS / BFS',
    tier: 4,
    prerequisites: ['tree-dfs'],
    description:
      'Trees without the guarantee of no cycles, so you need a visited set. BFS gives shortest path in an unweighted graph; DFS gives connectivity and components.',
    template: `seen = set()
def dfs(node):
    if node in seen:
        return
    seen.add(node)
    for nxt in neighbours(node):
        dfs(nxt)`,
  },
  {
    slug: 'topological-sort',
    name: 'Topological Sort',
    tier: 5,
    prerequisites: ['graph-traversal'],
    description:
      'Linear ordering of a DAG respecting all edges. Kahn\'s algorithm doubles as cycle detection: if you cannot drain the queue, there is a cycle.',
    template: `indeg = Counter()
q = deque([n for n in nodes if indeg[n] == 0])
while q:
    n = q.popleft()
    order.append(n)
    for m in adj[n]:
        indeg[m] -= 1
        if indeg[m] == 0:
            q.append(m)`,
  },
  {
    slug: 'union-find',
    name: 'Union-Find',
    tier: 5,
    prerequisites: ['graph-traversal'],
    description:
      'Disjoint set with path compression and union by rank. Near-constant merge and connectivity queries, which beats DFS when edges arrive incrementally.',
    template: `def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x`,
  },
  {
    slug: 'shortest-path',
    name: 'Weighted Shortest Path & MST',
    tier: 5,
    prerequisites: ['graph-traversal', 'heap-top-k'],
    description:
      "Dijkstra, Bellman-Ford, Prim. Once edges carry weights, BFS stops working and you need a priority queue or repeated relaxation.",
    template: `pq = [(0, src)]
while pq:
    cost, node = heapq.heappop(pq)
    if node in done: continue
    done.add(node)
    for nxt, w in adj[node]:
        heapq.heappush(pq, (cost + w, nxt))`,
  },
  {
    slug: 'dp-1d',
    name: 'Dynamic Programming (1-D)',
    tier: 4,
    prerequisites: ['recursion'],
    description:
      'One state variable, each answer built from a constant number of earlier ones. Write the recurrence before the loop, always.',
    template: `dp = [base] * (n + 1)
for i in range(1, n + 1):
    dp[i] = combine(dp[i - 1], dp[i - 2])`,
  },
  {
    slug: 'dp-knapsack',
    name: 'Dynamic Programming (knapsack)',
    tier: 5,
    prerequisites: ['dp-1d'],
    description:
      'Choose a subset subject to a capacity. The distinction that matters: 0/1 iterates capacity descending, unbounded iterates ascending.',
    template: `dp = [0] * (cap + 1)
for w, v in items:
    for c in range(cap, w - 1, -1):   # 0/1
        dp[c] = max(dp[c], dp[c - w] + v)`,
  },
  {
    slug: 'dp-grid',
    name: 'Dynamic Programming (grid & interval)',
    tier: 5,
    prerequisites: ['dp-1d'],
    description:
      'Two-dimensional state over a matrix or over interval endpoints. Interval DP builds by increasing length rather than by index.',
    template: `dp = [[0] * m for _ in range(n)]
for i in range(n):
    for j in range(m):
        dp[i][j] = combine(dp[i - 1][j], dp[i][j - 1])`,
  },
  {
    slug: 'dp-string',
    name: 'Dynamic Programming (strings)',
    tier: 5,
    prerequisites: ['dp-grid'],
    description:
      'Two strings, state indexed by a position in each. Edit distance, LCS, and matching all share the same match / skip-one / skip-other branch.',
    template: `for i in range(1, len(a) + 1):
    for j in range(1, len(b) + 1):
        if a[i - 1] == b[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])`,
  },
  {
    slug: 'greedy',
    name: 'Greedy',
    tier: 3,
    prerequisites: ['arrays-hashing'],
    description:
      'Take the locally best option and never reconsider. Cheap to code, hard to justify — the work is the exchange argument proving it is safe.',
    template: `best = 0
reach = 0
for i, x in enumerate(arr):
    if i > reach:
        return False
    reach = max(reach, i + x)`,
  },
  {
    slug: 'intervals',
    name: 'Intervals',
    tier: 3,
    prerequisites: ['arrays-hashing'],
    description:
      'Sort by start or by end, then sweep. Which key you sort by is the whole decision: by end for max non-overlapping, by start for merging.',
    template: `intervals.sort(key=lambda x: x[0])
for start, end in intervals:
    if start <= merged[-1][1]:
        merged[-1][1] = max(merged[-1][1], end)
    else:
        merged.append([start, end])`,
  },
  {
    slug: 'bit-manipulation',
    name: 'Bit Manipulation',
    tier: 2,
    prerequisites: [],
    description:
      'XOR cancels duplicates, n & (n-1) clears the lowest set bit, shifts index into a bitmask. Mostly a vocabulary of identities.',
    template: `x & 1          # lowest bit
x >> 1         # divide by two
x ^ y          # differing bits
n & (n - 1)    # clear lowest set bit`,
  },
  {
    slug: 'math-geometry',
    name: 'Math & Geometry',
    tier: 2,
    prerequisites: [],
    description:
      'Matrix rotation, coordinate arithmetic, digit manipulation, overflow handling. Less a technique than a set of problems that reward careful index work.',
    template: `# rotate n x n matrix in place: transpose, then reverse each row
for i in range(n):
    for j in range(i + 1, n):
        m[i][j], m[j][i] = m[j][i], m[i][j]
for row in m:
    row.reverse()`,
  },
];
