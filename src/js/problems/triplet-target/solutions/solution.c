// O(n) time - merges only raise values, so a triplet above the target anywhere is useless,
// and merging every other one is the best any sequence of merges can do.
bool mergeTriplets(int** triplets, int tripletsSize, int* tripletsColSize, int* target, int targetSize) {
    int x = target[0], y = target[1], z = target[2];
    int d = 0, e = 0, f = 0;
    for (int i = 0; i < tripletsSize; i++) {
        int a = triplets[i][0], b = triplets[i][1], c = triplets[i][2];
        // Skip a triplet that overshoots: it would carry the overshoot into every merge.
        if (a <= x && b <= y && c <= z) {
            if (a > d) d = a;
            if (b > e) e = b;
            if (c > f) f = c;
        }
    }
    return d == x && e == y && f == z;
}
