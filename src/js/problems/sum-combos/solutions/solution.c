// Depth-first search over sorted values. Recursing with the same index lets a value repeat, and
// never stepping back to a smaller value builds each multiset exactly once, in order.
static int cmpInt(const void* x, const void* y) {
    int a = *(const int*)x, b = *(const int*)y;
    return (a > b) - (a < b);
}

static int* vals;
static int valsN;
// Every value is at least 2 and the target at most 40, so a combination has at most 20 values.
static int path[64];
static int** out;
static int* outCols;
static int outN;
static int outCap;

static void dfs(int start, int left, int depth) {
    if (left == 0) {
        // The answer count is not known up front, so grow the result arrays by doubling.
        if (outN == outCap) {
            outCap *= 2;
            out = realloc(out, sizeof(int*) * outCap);
            outCols = realloc(outCols, sizeof(int) * outCap);
        }
        int* s = malloc(sizeof(int) * (depth ? depth : 1));
        memcpy(s, path, sizeof(int) * depth);
        out[outN] = s;
        outCols[outN++] = depth;
        return;
    }
    // Sorted, so once one value overshoots, every later one does too.
    for (int i = start; i < valsN && vals[i] <= left; i++) {
        path[depth] = vals[i];
        dfs(i, left - vals[i], depth + 1);
    }
}

int** combinationSum(int* candidates, int candidatesSize, int target, int* returnSize, int** returnColumnSizes) {
    vals = malloc(sizeof(int) * candidatesSize);
    memcpy(vals, candidates, sizeof(int) * candidatesSize);
    qsort(vals, candidatesSize, sizeof(int), cmpInt);
    valsN = candidatesSize;
    outCap = 16;
    out = malloc(sizeof(int*) * outCap);
    outCols = malloc(sizeof(int) * outCap);
    outN = 0;
    dfs(0, target, 0);
    free(vals);
    *returnSize = outN;
    *returnColumnSizes = outCols;
    return out;
}
