// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0105.Construct%20Binary%20Tree%20from%20Preorder%20and%20Inorder%20Traversal/Solution.ts
// O(n) time, O(n) space: map each value to its inorder index once, then split recursively.
function buildTree(preorder: number[], inorder: number[]): TreeNode | null {
  // One map lookup per node replaces a scan of inorder, which would make the build O(n^2).
  const index = new Map<number, number>();
  inorder.forEach((v, i) => index.set(v, i));
  // Builds the subtree whose preorder starts at i and whose inorder is the n values from j.
  const build = (i: number, j: number, n: number): TreeNode | null => {
    if (n <= 0) return null;
    const k = index.get(preorder[i])!;
    const leftSize = k - j;
    // The left subtree is the next leftSize values of preorder; the right one follows it.
    const left = build(i + 1, j, leftSize);
    const right = build(i + 1 + leftSize, k + 1, n - 1 - leftSize);
    return new TreeNode(preorder[i], left, right);
  };
  return build(0, 0, preorder.length);
}
