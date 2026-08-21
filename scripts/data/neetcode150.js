/**
 * NeetCode 150, in sheet order.
 *
 * Tuple: [slug, title, difficulty, leetcodeId, patterns[], timeCx, spaceCx]
 *
 * Complexity here is the *optimal* solution's complexity and is used as
 * deterministic ground truth for the complexity check on the problem page —
 * the user commits to an answer first, we compare, and the AI only ever
 * explains a mismatch we already detected.
 *
 * The enum deliberately mirrors the seven options in the user-facing dropdown,
 * so anything that is really O(n*m), O(n*amount) or O(n^3) is recorded at the
 * nearest option the user could actually have picked (usually o_n_squared).
 * Space excludes the output buffer.
 */

const P = {
  ARR: 'arrays-hashing',
  PRE: 'prefix-sum',
  TWO: 'two-pointers',
  FAST: 'fast-slow-pointers',
  SWF: 'sliding-window-fixed',
  SWV: 'sliding-window-variable',
  STK: 'stack',
  MONO: 'monotonic-stack',
  BS: 'binary-search',
  BSA: 'binary-search-on-answer',
  LL: 'linked-list',
  REC: 'recursion',
  TDFS: 'tree-dfs',
  TBFS: 'tree-bfs',
  BST: 'bst',
  TRIE: 'trie',
  HEAP: 'heap-top-k',
  BT: 'backtracking',
  GRAPH: 'graph-traversal',
  TOPO: 'topological-sort',
  UF: 'union-find',
  SP: 'shortest-path',
  DP1: 'dp-1d',
  DPK: 'dp-knapsack',
  DPG: 'dp-grid',
  DPS: 'dp-string',
  GREED: 'greedy',
  INT: 'intervals',
  BIT: 'bit-manipulation',
  MATH: 'math-geometry',
};

const O1 = 'o_1';
const OLOGN = 'o_log_n';
const ON = 'o_n';
const ONLOGN = 'o_n_log_n';
const ON2 = 'o_n_squared';
const O2N = 'o_2_n';
const ONFACT = 'o_n_factorial';

export const NEETCODE_150 = [
  // ---------------------------------------------------------- Arrays & Hashing
  ['contains-duplicate', 'Contains Duplicate', 'easy', 217, [P.ARR], ON, ON],
  ['valid-anagram', 'Valid Anagram', 'easy', 242, [P.ARR], ON, O1],
  ['two-sum', 'Two Sum', 'easy', 1, [P.ARR], ON, ON],
  ['group-anagrams', 'Group Anagrams', 'medium', 49, [P.ARR], ON, ON],
  ['top-k-frequent-elements', 'Top K Frequent Elements', 'medium', 347, [P.ARR, P.HEAP], ON, ON],
  ['encode-and-decode-strings', 'Encode and Decode Strings', 'medium', 271, [P.ARR], ON, ON],
  ['product-of-array-except-self', 'Product of Array Except Self', 'medium', 238, [P.PRE], ON, O1],
  ['valid-sudoku', 'Valid Sudoku', 'medium', 36, [P.ARR], ON2, ON2],
  ['longest-consecutive-sequence', 'Longest Consecutive Sequence', 'medium', 128, [P.ARR], ON, ON],

  // ------------------------------------------------------------- Two Pointers
  ['valid-palindrome', 'Valid Palindrome', 'easy', 125, [P.TWO], ON, O1],
  ['two-sum-ii-input-array-is-sorted', 'Two Sum II - Input Array Is Sorted', 'medium', 167, [P.TWO], ON, O1],
  ['3sum', '3Sum', 'medium', 15, [P.TWO], ON2, O1],
  ['container-with-most-water', 'Container With Most Water', 'medium', 11, [P.TWO], ON, O1],
  ['trapping-rain-water', 'Trapping Rain Water', 'hard', 42, [P.TWO, P.MONO], ON, O1],

  // ------------------------------------------------------------ Sliding Window
  ['best-time-to-buy-and-sell-stock', 'Best Time to Buy and Sell Stock', 'easy', 121, [P.SWV], ON, O1],
  ['longest-substring-without-repeating-characters', 'Longest Substring Without Repeating Characters', 'medium', 3, [P.SWV], ON, ON],
  ['longest-repeating-character-replacement', 'Longest Repeating Character Replacement', 'medium', 424, [P.SWV], ON, O1],
  ['permutation-in-string', 'Permutation in String', 'medium', 567, [P.SWF], ON, O1],
  ['minimum-window-substring', 'Minimum Window Substring', 'hard', 76, [P.SWV], ON, ON],
  ['sliding-window-maximum', 'Sliding Window Maximum', 'hard', 239, [P.SWF, P.MONO], ON, ON],

  // -------------------------------------------------------------------- Stack
  ['valid-parentheses', 'Valid Parentheses', 'easy', 20, [P.STK], ON, ON],
  ['min-stack', 'Min Stack', 'medium', 155, [P.STK], O1, ON],
  ['evaluate-reverse-polish-notation', 'Evaluate Reverse Polish Notation', 'medium', 150, [P.STK], ON, ON],
  ['generate-parentheses', 'Generate Parentheses', 'medium', 22, [P.BT], O2N, ON],
  ['daily-temperatures', 'Daily Temperatures', 'medium', 739, [P.MONO], ON, ON],
  ['car-fleet', 'Car Fleet', 'medium', 853, [P.MONO], ONLOGN, ON],
  ['largest-rectangle-in-histogram', 'Largest Rectangle in Histogram', 'hard', 84, [P.MONO], ON, ON],

  // ------------------------------------------------------------- Binary Search
  ['binary-search', 'Binary Search', 'easy', 704, [P.BS], OLOGN, O1],
  ['search-a-2d-matrix', 'Search a 2D Matrix', 'medium', 74, [P.BS], OLOGN, O1],
  ['koko-eating-bananas', 'Koko Eating Bananas', 'medium', 875, [P.BSA], ONLOGN, O1],
  ['find-minimum-in-rotated-sorted-array', 'Find Minimum in Rotated Sorted Array', 'medium', 153, [P.BS], OLOGN, O1],
  ['search-in-rotated-sorted-array', 'Search in Rotated Sorted Array', 'medium', 33, [P.BS], OLOGN, O1],
  ['time-based-key-value-store', 'Time Based Key-Value Store', 'medium', 981, [P.BS, P.ARR], OLOGN, ON],
  ['median-of-two-sorted-arrays', 'Median of Two Sorted Arrays', 'hard', 4, [P.BS], OLOGN, O1],

  // --------------------------------------------------------------- Linked List
  ['reverse-linked-list', 'Reverse Linked List', 'easy', 206, [P.LL], ON, O1],
  ['merge-two-sorted-lists', 'Merge Two Sorted Lists', 'easy', 21, [P.LL], ON, O1],
  ['reorder-list', 'Reorder List', 'medium', 143, [P.LL, P.FAST], ON, O1],
  ['remove-nth-node-from-end-of-list', 'Remove Nth Node From End of List', 'medium', 19, [P.LL, P.TWO], ON, O1],
  ['copy-list-with-random-pointer', 'Copy List With Random Pointer', 'medium', 138, [P.LL, P.ARR], ON, ON],
  ['add-two-numbers', 'Add Two Numbers', 'medium', 2, [P.LL], ON, O1],
  ['linked-list-cycle', 'Linked List Cycle', 'easy', 141, [P.FAST], ON, O1],
  ['find-the-duplicate-number', 'Find the Duplicate Number', 'medium', 287, [P.FAST], ON, O1],
  ['lru-cache', 'LRU Cache', 'medium', 146, [P.LL, P.ARR], O1, ON],
  ['merge-k-sorted-lists', 'Merge k Sorted Lists', 'hard', 23, [P.LL, P.HEAP], ONLOGN, ON],
  ['reverse-nodes-in-k-group', 'Reverse Nodes in k-Group', 'hard', 25, [P.LL], ON, O1],

  // --------------------------------------------------------------------- Trees
  ['invert-binary-tree', 'Invert Binary Tree', 'easy', 226, [P.TDFS], ON, ON],
  ['maximum-depth-of-binary-tree', 'Maximum Depth of Binary Tree', 'easy', 104, [P.TDFS], ON, ON],
  ['diameter-of-binary-tree', 'Diameter of Binary Tree', 'easy', 543, [P.TDFS], ON, ON],
  ['balanced-binary-tree', 'Balanced Binary Tree', 'easy', 110, [P.TDFS], ON, ON],
  ['same-tree', 'Same Tree', 'easy', 100, [P.TDFS], ON, ON],
  ['subtree-of-another-tree', 'Subtree of Another Tree', 'easy', 572, [P.TDFS], ON2, ON],
  ['lowest-common-ancestor-of-a-binary-search-tree', 'Lowest Common Ancestor of a Binary Search Tree', 'medium', 235, [P.BST], OLOGN, O1],
  ['binary-tree-level-order-traversal', 'Binary Tree Level Order Traversal', 'medium', 102, [P.TBFS], ON, ON],
  ['binary-tree-right-side-view', 'Binary Tree Right Side View', 'medium', 199, [P.TBFS], ON, ON],
  ['count-good-nodes-in-binary-tree', 'Count Good Nodes in Binary Tree', 'medium', 1448, [P.TDFS], ON, ON],
  ['validate-binary-search-tree', 'Validate Binary Search Tree', 'medium', 98, [P.BST], ON, ON],
  ['kth-smallest-element-in-a-bst', 'Kth Smallest Element in a BST', 'medium', 230, [P.BST], ON, ON],
  ['construct-binary-tree-from-preorder-and-inorder-traversal', 'Construct Binary Tree from Preorder and Inorder Traversal', 'medium', 105, [P.TDFS, P.REC], ON, ON],
  ['binary-tree-maximum-path-sum', 'Binary Tree Maximum Path Sum', 'hard', 124, [P.TDFS], ON, ON],
  ['serialize-and-deserialize-binary-tree', 'Serialize and Deserialize Binary Tree', 'hard', 297, [P.TDFS], ON, ON],

  // --------------------------------------------------------------------- Tries
  ['implement-trie-prefix-tree', 'Implement Trie (Prefix Tree)', 'medium', 208, [P.TRIE], ON, ON],
  ['design-add-and-search-words-data-structure', 'Design Add and Search Words Data Structure', 'medium', 211, [P.TRIE, P.BT], ON, ON],
  ['word-search-ii', 'Word Search II', 'hard', 212, [P.TRIE, P.BT, P.GRAPH], ON2, ON],

  // ------------------------------------------------------------ Heap / Priority
  ['kth-largest-element-in-a-stream', 'Kth Largest Element in a Stream', 'easy', 703, [P.HEAP], OLOGN, ON],
  ['last-stone-weight', 'Last Stone Weight', 'easy', 1046, [P.HEAP], ONLOGN, ON],
  ['k-closest-points-to-origin', 'K Closest Points to Origin', 'medium', 973, [P.HEAP], ONLOGN, ON],
  ['kth-largest-element-in-an-array', 'Kth Largest Element in an Array', 'medium', 215, [P.HEAP], ON, O1],
  ['task-scheduler', 'Task Scheduler', 'medium', 621, [P.HEAP, P.GREED], ON, O1],
  ['design-twitter', 'Design Twitter', 'medium', 355, [P.HEAP, P.ARR], ONLOGN, ON],
  ['find-median-from-data-stream', 'Find Median from Data Stream', 'hard', 295, [P.HEAP], OLOGN, ON],

  // -------------------------------------------------------------- Backtracking
  ['subsets', 'Subsets', 'medium', 78, [P.BT], O2N, ON],
  ['combination-sum', 'Combination Sum', 'medium', 39, [P.BT], O2N, ON],
  ['permutations', 'Permutations', 'medium', 46, [P.BT], ONFACT, ON],
  ['subsets-ii', 'Subsets II', 'medium', 90, [P.BT], O2N, ON],
  ['combination-sum-ii', 'Combination Sum II', 'medium', 40, [P.BT], O2N, ON],
  ['word-search', 'Word Search', 'medium', 79, [P.BT, P.GRAPH], O2N, ON],
  ['palindrome-partitioning', 'Palindrome Partitioning', 'medium', 131, [P.BT], O2N, ON],
  ['letter-combinations-of-a-phone-number', 'Letter Combinations of a Phone Number', 'medium', 17, [P.BT], O2N, ON],
  ['n-queens', 'N-Queens', 'hard', 51, [P.BT], ONFACT, ON2],

  // -------------------------------------------------------------------- Graphs
  ['number-of-islands', 'Number of Islands', 'medium', 200, [P.GRAPH], ON2, ON2],
  ['clone-graph', 'Clone Graph', 'medium', 133, [P.GRAPH], ON, ON],
  ['max-area-of-island', 'Max Area of Island', 'medium', 695, [P.GRAPH], ON2, ON2],
  ['pacific-atlantic-water-flow', 'Pacific Atlantic Water Flow', 'medium', 417, [P.GRAPH], ON2, ON2],
  ['surrounded-regions', 'Surrounded Regions', 'medium', 130, [P.GRAPH], ON2, ON2],
  ['rotting-oranges', 'Rotting Oranges', 'medium', 994, [P.GRAPH], ON2, ON2],
  ['walls-and-gates', 'Walls and Gates', 'medium', 286, [P.GRAPH], ON2, ON2],
  ['course-schedule', 'Course Schedule', 'medium', 207, [P.TOPO], ON, ON],
  ['course-schedule-ii', 'Course Schedule II', 'medium', 210, [P.TOPO], ON, ON],
  ['redundant-connection', 'Redundant Connection', 'medium', 684, [P.UF], ON, ON],
  ['number-of-connected-components-in-an-undirected-graph', 'Number of Connected Components in an Undirected Graph', 'medium', 323, [P.UF, P.GRAPH], ON, ON],
  ['graph-valid-tree', 'Graph Valid Tree', 'medium', 261, [P.UF, P.GRAPH], ON, ON],
  ['word-ladder', 'Word Ladder', 'hard', 127, [P.GRAPH], ON2, ON],

  // ----------------------------------------------------------- Advanced Graphs
  ['reconstruct-itinerary', 'Reconstruct Itinerary', 'hard', 332, [P.GRAPH], ONLOGN, ON],
  ['min-cost-to-connect-all-points', 'Min Cost to Connect All Points', 'medium', 1584, [P.SP], ON2, ON2],
  ['network-delay-time', 'Network Delay Time', 'medium', 743, [P.SP], ONLOGN, ON],
  ['swim-in-rising-water', 'Swim in Rising Water', 'hard', 778, [P.SP, P.BSA], ON2, ON2],
  ['alien-dictionary', 'Alien Dictionary', 'hard', 269, [P.TOPO], ON, O1],
  ['cheapest-flights-within-k-stops', 'Cheapest Flights Within K Stops', 'medium', 787, [P.SP], ON2, ON],

  // ------------------------------------------------------------------ 1-D DP
  ['climbing-stairs', 'Climbing Stairs', 'easy', 70, [P.DP1], ON, O1],
  ['min-cost-climbing-stairs', 'Min Cost Climbing Stairs', 'easy', 746, [P.DP1], ON, O1],
  ['house-robber', 'House Robber', 'medium', 198, [P.DP1], ON, O1],
  ['house-robber-ii', 'House Robber II', 'medium', 213, [P.DP1], ON, O1],
  ['longest-palindromic-substring', 'Longest Palindromic Substring', 'medium', 5, [P.DPS, P.TWO], ON2, O1],
  ['palindromic-substrings', 'Palindromic Substrings', 'medium', 647, [P.DPS, P.TWO], ON2, O1],
  ['decode-ways', 'Decode Ways', 'medium', 91, [P.DP1], ON, O1],
  ['coin-change', 'Coin Change', 'medium', 322, [P.DPK], ON2, ON],
  ['maximum-product-subarray', 'Maximum Product Subarray', 'medium', 152, [P.DP1], ON, O1],
  ['word-break', 'Word Break', 'medium', 139, [P.DP1], ON2, ON],
  ['longest-increasing-subsequence', 'Longest Increasing Subsequence', 'medium', 300, [P.DP1, P.BS], ONLOGN, ON],
  ['partition-equal-subset-sum', 'Partition Equal Subset Sum', 'medium', 416, [P.DPK], ON2, ON],

  // ------------------------------------------------------------------ 2-D DP
  ['unique-paths', 'Unique Paths', 'medium', 62, [P.DPG], ON2, ON],
  ['longest-common-subsequence', 'Longest Common Subsequence', 'medium', 1143, [P.DPS], ON2, ON],
  ['best-time-to-buy-and-sell-stock-with-cooldown', 'Best Time to Buy and Sell Stock With Cooldown', 'medium', 309, [P.DP1], ON, ON],
  ['coin-change-ii', 'Coin Change II', 'medium', 518, [P.DPK], ON2, ON],
  ['target-sum', 'Target Sum', 'medium', 494, [P.DPK], ON2, ON],
  ['interleaving-string', 'Interleaving String', 'medium', 97, [P.DPS], ON2, ON],
  ['longest-increasing-path-in-a-matrix', 'Longest Increasing Path in a Matrix', 'hard', 329, [P.DPG, P.GRAPH], ON2, ON2],
  ['distinct-subsequences', 'Distinct Subsequences', 'hard', 115, [P.DPS], ON2, ON],
  ['edit-distance', 'Edit Distance', 'medium', 72, [P.DPS], ON2, ON],
  ['burst-balloons', 'Burst Balloons', 'hard', 312, [P.DPG], ON2, ON2],
  ['regular-expression-matching', 'Regular Expression Matching', 'hard', 10, [P.DPS], ON2, ON2],

  // -------------------------------------------------------------------- Greedy
  ['maximum-subarray', 'Maximum Subarray', 'medium', 53, [P.GREED, P.DP1], ON, O1],
  ['jump-game', 'Jump Game', 'medium', 55, [P.GREED], ON, O1],
  ['jump-game-ii', 'Jump Game II', 'medium', 45, [P.GREED], ON, O1],
  ['gas-station', 'Gas Station', 'medium', 134, [P.GREED], ON, O1],
  ['hand-of-straights', 'Hand of Straights', 'medium', 846, [P.GREED], ONLOGN, ON],
  ['merge-triplets-to-form-target-triplet', 'Merge Triplets to Form Target Triplet', 'medium', 1899, [P.GREED], ON, O1],
  ['partition-labels', 'Partition Labels', 'medium', 763, [P.GREED, P.INT], ON, O1],
  ['valid-parenthesis-string', 'Valid Parenthesis String', 'medium', 678, [P.GREED], ON, O1],

  // ----------------------------------------------------------------- Intervals
  ['insert-interval', 'Insert Interval', 'medium', 57, [P.INT], ON, ON],
  ['merge-intervals', 'Merge Intervals', 'medium', 56, [P.INT], ONLOGN, ON],
  ['non-overlapping-intervals', 'Non-overlapping Intervals', 'medium', 435, [P.INT, P.GREED], ONLOGN, O1],
  ['meeting-rooms', 'Meeting Rooms', 'easy', 252, [P.INT], ONLOGN, O1],
  ['meeting-rooms-ii', 'Meeting Rooms II', 'medium', 253, [P.INT, P.HEAP], ONLOGN, ON],
  ['minimum-interval-to-include-each-query', 'Minimum Interval to Include Each Query', 'hard', 1851, [P.INT, P.HEAP], ONLOGN, ON],

  // ----------------------------------------------------------- Math & Geometry
  ['rotate-image', 'Rotate Image', 'medium', 48, [P.MATH], ON2, O1],
  ['spiral-matrix', 'Spiral Matrix', 'medium', 54, [P.MATH], ON2, O1],
  ['set-matrix-zeroes', 'Set Matrix Zeroes', 'medium', 73, [P.MATH], ON2, O1],
  ['happy-number', 'Happy Number', 'easy', 202, [P.MATH, P.FAST], OLOGN, O1],
  ['plus-one', 'Plus One', 'easy', 66, [P.MATH], ON, O1],
  ['powx-n', 'Pow(x, n)', 'medium', 50, [P.MATH, P.REC], OLOGN, OLOGN],
  ['multiply-strings', 'Multiply Strings', 'medium', 43, [P.MATH], ON2, ON],
  ['detect-squares', 'Detect Squares', 'medium', 2013, [P.MATH, P.ARR], ON, ON],

  // -------------------------------------------------------- Bit Manipulation
  ['single-number', 'Single Number', 'easy', 136, [P.BIT], ON, O1],
  ['number-of-1-bits', 'Number of 1 Bits', 'easy', 191, [P.BIT], O1, O1],
  ['counting-bits', 'Counting Bits', 'easy', 338, [P.BIT, P.DP1], ON, ON],
  ['reverse-bits', 'Reverse Bits', 'easy', 190, [P.BIT], O1, O1],
  ['missing-number', 'Missing Number', 'easy', 268, [P.BIT], ON, O1],
  ['sum-of-two-integers', 'Sum of Two Integers', 'medium', 371, [P.BIT], O1, O1],
  ['reverse-integer', 'Reverse Integer', 'medium', 7, [P.BIT, P.MATH], OLOGN, O1],
];

export const SHEETS = [
  {
    slug: 'neetcode-150',
    name: 'NeetCode 150',
    description:
      'The standard 150-problem curriculum, grouped by technique. Ordered so prerequisites land before the patterns that build on them.',
    problems: NEETCODE_150.map((p) => p[0]),
  },
];
