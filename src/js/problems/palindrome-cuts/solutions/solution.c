// O(2^n * n) time - a palindrome table answers each "is s[i..j] a palindrome" in O(1), then a
// search tries the shortest next piece first, which emits the answers in the required order.
static const char* str;
static int len;
static bool pal[16][16];
static int path[16];  // end index (exclusive) of each piece on the current path
static char*** out;
static int* outCols;
static int outN, outCap;

static void record(int depth) {
    // The answer count is not known up front, so the arrays grow by doubling.
    if (outN == outCap) {
        outCap *= 2;
        out = realloc(out, sizeof(char**) * outCap);
        outCols = realloc(outCols, sizeof(int) * outCap);
    }
    char** pieces = malloc(sizeof(char*) * depth);
    int start = 0;
    for (int k = 0; k < depth; k++) {
        int m = path[k] - start;
        pieces[k] = malloc(m + 1);
        memcpy(pieces[k], str + start, m);
        pieces[k][m] = '\0';
        start = path[k];
    }
    out[outN] = pieces;
    outCols[outN++] = depth;
}

static void dfs(int i, int depth) {
    if (i == len) {
        record(depth);
        return;
    }
    for (int j = i; j < len; j++) {
        if (pal[i][j]) {
            path[depth] = j + 1;
            dfs(j + 1, depth + 1);
        }
    }
}

char*** partition(char* s, int* returnSize, int** returnColumnSizes) {
    str = s;
    len = strlen(s);
    // Filled from the right so pal[i + 1][j - 1] is ready before pal[i][j] reads it.
    for (int i = len - 1; i >= 0; i--) {
        for (int j = i; j < len; j++) {
            pal[i][j] = s[i] == s[j] && (j - i < 2 || pal[i + 1][j - 1]);
        }
    }
    outCap = 16;
    outN = 0;
    out = malloc(sizeof(char**) * outCap);
    outCols = malloc(sizeof(int) * outCap);
    dfs(0, 0);
    *returnSize = outN;
    *returnColumnSizes = outCols;
    return out;
}
