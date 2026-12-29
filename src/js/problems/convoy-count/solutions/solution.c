// O(n log n) - sort cars from the front; a car starts a new convoy only when it would arrive
// strictly later than the convoy ahead, otherwise it catches that convoy by the target.
typedef struct { int pos; int speed; } Car;

// Descending by position; positions are distinct, so no tie order is needed.
static int byPositionDesc(const void* a, const void* b) {
    const Car* x = a;
    const Car* y = b;
    return (y->pos > x->pos) - (y->pos < x->pos);
}

int carFleet(int target, int* position, int positionSize, int* speed, int speedSize) {
    int n = positionSize;
    Car* cars = malloc(sizeof(Car) * (n ? n : 1));
    for (int i = 0; i < n; i++) {
        cars[i].pos = position[i];
        cars[i].speed = speed[i];
    }
    qsort(cars, n, sizeof(Car), byPositionDesc);
    int convoys = 0;
    // Arrival time of the convoy ahead as leadDist / leadSpeed; 0 / 1 before the first car.
    long long leadDist = 0, leadSpeed = 1;
    for (int i = 0; i < n; i++) {
        long long dist = target - cars[i].pos;
        // Cross-multiplied in 64 bits: both products reach 10^12, past int range.
        if (dist * leadSpeed > leadDist * cars[i].speed) {
            convoys++;
            leadDist = dist;
            leadSpeed = cars[i].speed;
        }
    }
    free(cars);
    return convoys;
}
