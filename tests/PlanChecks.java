import java.time.LocalDate;
import java.time.DayOfWeek;
import java.time.temporal.ChronoUnit;
import java.util.*;

// Independent calculations for the product plan. No device or account data.
class PlanChecks {
    static final int[] UNITS = {2,4,4,3,4,3};
    record Totals(long prayers, long rakats) {}
    record Counts(long calendarDays, long estimateDays, Totals schedule, Totals opening) {}
    record Slot(LocalDate date, int type) {}
    record Credit(String id, int type) {}
    static LocalDate day(String s) { return LocalDate.parse(s); }
    static long days(LocalDate left, LocalDate right) {
        return Math.max(0, ChronoUnit.DAYS.between(left, right));
    }
    static Totals totals(long[] counts) {
        long n=0, r=0;
        for(int i=0;i<counts.length;i++) {
            if(counts[i] < 0) throw new IllegalArgumentException("Review conflict");
            n += counts[i];
            r += counts[i]*UNITS[i];
        }
        return new Totals(n,r);
    }
    static long[] all(long d, boolean witr) {
        long[] v = new long[witr?6:5];
        Arrays.fill(v,d);
        return v;
    }
    static Counts calculate(LocalDate dob, LocalDate today, LocalDate start, LocalDate end, boolean witr) {
        if(dob.isAfter(today) || start.isBefore(dob) || end.isBefore(dob) || end.isAfter(today)) {
            throw new IllegalArgumentException("Invalid dates");
        }
        long d=days(dob.plusYears(7),today.plusDays(1)), b=days(start,end);
        return new Counts(d,b,totals(all(d,witr)),totals(all(b,witr)));
    }
    static Counts standard(String birth, String regular, String today) {
        return calculate(day(birth),day(today),day(birth).plusYears(7),day(regular),true);
    }
    static Totals balance(LocalDate start,LocalDate end,LocalDate today,List<LocalDate> skips,
                          List<Slot> performed,List<Slot> missed,List<Credit> madeUp) {
        Set<Slot> items = new HashSet<>();
        for(LocalDate d=start;d.isBefore(end);d=d.plusDays(1))
            for(int i=0;i<6;i++) items.add(new Slot(d,i));
        for(Slot s:missed) if(!s.date.isAfter(today)) items.add(s);
        items.removeIf(s -> skips.contains(s.date));
        items.removeAll(performed);
        long[] counts=new long[6];
        for(Slot s:items) counts[s.type]++;
        Set<String> seen = new HashSet<>();
        for(Credit event:madeUp) if(seen.add(event.id)) counts[event.type]--;
        return totals(counts);
    }
    static LocalDate finish(long prayers, int perDay, LocalDate first, Set<DayOfWeek> weekdays) {
        if(perDay<=0 || weekdays.isEmpty()) throw new IllegalArgumentException();
        if(prayers==0) return null;
        for(LocalDate d=first;;d=d.plusDays(1))
            if(weekdays.contains(d.getDayOfWeek()) && (prayers-=perDay)<=0) return d;
    }
    static boolean eligible(LocalDate last, LocalDate now,int gap, long remaining, boolean paused, boolean sent) {
        return remaining>0 && !paused && !sent && days(last,now)>=gap;
    }
    static int checks=0;
    static void eq(String label, Object a, Object b) {
        if(!Objects.equals(a,b)) throw new AssertionError(label+" got "+a+" expected "+b);
        checks++;
        System.out.println(checks+" PASS "+label+" "+a);
    }
    static void reject(String label,Runnable r) {
        try { r.run(); } catch(IllegalArgumentException e) { eq(label,true,true); return; }
        throw new AssertionError("Did not reject "+label);
    }
    public static void main(String[] args) {
        String birth="2017-02-28";
        LocalDate first=day("2024-02-28"), leap=day("2024-02-29"), regular=day("2024-03-02"), now=day("2024-03-04");
        eq("Before age seven",standard(birth,"2024-02-27","2024-02-27"),new Counts(0,0,new Totals(0,0),new Totals(0,0)));
        eq("Seventh birthday",standard(birth,"2024-02-28","2024-02-28"),new Counts(1,0,new Totals(6,20),new Totals(0,0)));
        eq("Regular before seven",standard(birth,"2024-02-01","2024-03-04").opening,new Totals(0,0));
        eq("Leap day included, boundary excluded",standard(birth,"2024-03-02","2024-03-04"),new Counts(6,3,new Totals(36,120),new Totals(18,60)));
        eq("Leap birthday",standard("2016-02-29","2023-03-01","2023-03-01"),new Counts(2,1,new Totals(12,40),new Totals(6,20)));
        eq("Full leap year",standard("2017-01-01","2025-01-01","2025-01-10"),new Counts(376,366,new Totals(2256,7520),new Totals(2196,7320)));
        eq("Ten full years",standard("2000-01-01","2017-01-01","2025-01-10").opening,new Totals(21918,73060));
        eq("Custom estimate start",calculate(day(birth),now,leap,regular,true),new Counts(6,2,new Totals(36,120),new Totals(12,40)));
        eq("Witr excluded",calculate(day(birth),now,first,regular,false),new Counts(6,3,new Totals(30,102),new Totals(15,51)));
        eq("Through yesterday at setup",calculate(day(birth),now,first,now,true).opening,new Totals(30,100));
        eq("Frozen opening balance",calculate(day(birth),now.plusDays(1),first,now,true).opening,new Totals(30,100));
        reject("Future DOB",()->standard("2025-01-01","2024-02-28","2024-03-04"));
        reject("Future regular date",()->standard(birth,"2024-03-05","2024-03-04"));
        reject("Regular date before DOB",()->standard(birth,"2016-01-01","2024-03-04"));
        List<LocalDate> skips=List.of(leap,leap);
        List<Slot> performed=List.of(new Slot(first,0),new Slot(leap,0));
        Slot maghrib=new Slot(regular,3);
        List<Slot> missed=List.of(maghrib,maghrib,new Slot(first,3));
        Credit dhuhr=new Credit("A",1);
        eq("Overlaps, duplicates, prior prayer and confirmed miss",balance(first,regular,now,skips,performed,missed,List.of()),new Totals(12,41));
        eq("Dhuhr completion and retry",balance(first,regular,now,skips,performed,missed,List.of(dhuhr,dhuhr)),new Totals(11,37));
        eq("Undo Dhuhr",balance(first,regular,now,skips,performed,missed,List.of()),new Totals(12,41));
        reject("Over-credit one type",()->balance(first,first.plusDays(1),now,List.of(),List.of(),List.of(),List.of(dhuhr,new Credit("B",1))));
        eq("One set daily",finish(2196,6,day("2025-01-10"),EnumSet.allOf(DayOfWeek.class)), day("2026-01-10"));
        eq("Two prayers per weekday",finish(11,2,now,EnumSet.range(DayOfWeek.MONDAY,DayOfWeek.FRIDAY)),day("2024-03-11"));
        eq("Finished",finish(0,2,now,EnumSet.allOf(DayOfWeek.class)),null);
        reject("No pace",()->finish(1,0,now,EnumSet.allOf(DayOfWeek.class)));
        eq("Day two for two-day setting",eligible(regular,now,2,11,false,false),true);
        eq("Day two for three-day setting",eligible(regular,now,3,11,false,false),false);
        eq("Day three",eligible(regular,now.plusDays(1),3,11,false,false),true);
        eq("Pause",eligible(regular,now,2,11,true,false),false);
        eq("Empty balance",eligible(regular,now,2,0,false,false),false);
        eq("Already sent",eligible(regular,now,2,11,false,true),false);
        eq("Log resets clock",eligible(now,now,2,11,false,false),false);
        LocalDate start200=day("2024-01-01"),end200=day("2024-07-19");
        eq("Two hundred complete dates",days(start200,end200),200L);
        long[] left=all(200,true);
        long[] expectedByPrayer={400,800,800,600,800,600};
        for(int i=0;i<6;i++)
            eq("Count and rakats for type "+i,new Totals(left[i],left[i]*UNITS[i]),new Totals(200,expectedByPrayer[i]));
        eq("All six for 200 days",totals(left),new Totals(1200,4000));
        eq("One Qaza Fajr",balance(start200,end200,end200,List.of(),List.of(),List.of(),List.of(new Credit("f",0))),new Totals(1199,3998));
        eq("Fajr and Dhuhr",balance(start200,end200,end200,List.of(),List.of(),List.of(),List.of(new Credit("f",0),new Credit("d",1))),new Totals(1198,3994));
        eq("Equal counts, different rakats",balance(start200,end200,end200,List.of(),List.of(),List.of(),List.of(new Credit("i",4))),new Totals(1199,3996));
        eq("One of each complete",totals(all(199,true)),new Totals(1194,3980));
        eq("200 days without Witr",totals(all(200,false)),new Totals(1000,3400));
        eq("Two per active day",finish(1200,2,first,EnumSet.allOf(DayOfWeek.class)),first.plusDays(599));
        System.out.println("Passed "+checks+" checks");
    }
}
