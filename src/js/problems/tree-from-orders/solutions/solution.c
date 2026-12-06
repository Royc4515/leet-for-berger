// O(n) time: index each value's inorder position once, then split recursively. Values lie in
// [-10^6, 10^6], so a plain array indexed by value + 10^6 is the map, with no hashing needed.
#define VAL_OFFSET 1000000

static int* pre;
static int* pos;

// Builds the subtree whose preorder starts at i and whose inorder is the n values from j.
static struct TreeNode* build(int i, int j, int n) {
    if (n <= 0) return NULL;
    int k = pos[pre[i] + VAL_OFFSET];
    int leftSize = k - j;
    struct TreeNode* node = malloc(sizeof(struct TreeNode));
    node->val = pre[i];
    // The left subtree is the next leftSize values of preorder; the right one follows it.
    node->left = build(i + 1, j, leftSize);
    node->right = build(i + 1 + leftSize, k + 1, n - 1 - leftSize);
    return node;
}

struct TreeNode* buildTree(int* preorder, int preorderSize, int* inorder, int inorderSize) {
    // One array lookup per node replaces a scan of inorder, which would make the build O(n^2).
    pos = malloc(sizeof(int) * (2 * VAL_OFFSET + 1));
    for (int i = 0; i < inorderSize; i++) pos[inorder[i] + VAL_OFFSET] = i;
    pre = preorder;
    struct TreeNode* root = build(0, 0, preorderSize);
    free(pos);
    return root;
}
