"""Authored development cases. No participant data. Run with python field_check.py."""
from collections import Counter
from engine import Item, audit

groups = [
 ("What is the percentage increase in production from 2023 to 2024?", "units", {"2023":40,"2024":80}, [
 ("missing","Production increased from 2023 to 2024."),
 ("pass","In 2023, production was 40 units. In 2024, production was 80 units."),
 ("pass","Sales were 40 units in 2023 and 80 units in 2024."),
 ("pass","2023: 40 units; 2024: 80 units."),
 ("missing","2024: 80 units."),
 ("conflict","Output fell."),
 ("conflict","2023: 40 units; 2024: 90 units."),
 ("leak","Production doubled."),
 ("leak","An increase of 100%."),
 ("review","Output grew at roughly the same pace as the year before.")]),
 ("Which month had the highest rainfall?", "mm", {"July":120,"August":82,"September":70}, [
 ("leak","July had the highest rainfall."),
 ("leak","July was the wettest month."),
 ("missing","July: 120 mm; August: 82 mm."),
 ("missing","September: 70 mm."),
 ("pass","July: 120 mm; August: 82 mm; September: 70 mm."),
 ("pass","September: 70 mm. August: 82 mm. July: 120 mm."),
 ("conflict","July: 12 mm; August: 82 mm; September: 70 mm."),
 ("conflict","August: 28 mm."),
 ("review","Rainfall varied throughout the monsoon."),
 ("review","July and August together account for most of the rain.")]),
 ("Calculate the average temperature.", "degrees", {"Mon":18,"Tue":21,"Wed":24}, [
 ("pass","Mon: 18 degrees; Tue: 21 degrees; Wed: 24 degrees."),
 ("pass","Wed: 24 degrees; Mon: 18 degrees; Tue: 21 degrees."),
 ("conflict","Mon: 18 degrees; Tue: 12 degrees; Wed: 24 degrees."),
 ("conflict","Wed: 25 degrees."),
 ("missing","Tue: 21 degrees."),
 ("missing","Mon: 18 degrees; Wed: 24 degrees."),
 ("leak","The mean is 21 degrees."),
 ("leak","The average temperature was 21 degrees."),
 ("review","Wednesday was a warm day."),
 ("review","The middle day was halfway between the other two.")]),
 ("Find the total number of books read.", "books", {"Asha":8,"Noor":12,"Leo":5}, [
 ("pass","Asha: 8 books; Noor: 12 books; Leo: 5 books."),
 ("pass","Leo: 5 books. Asha: 8 books. Noor: 12 books."),
 ("conflict","Asha: 5 books; Noor: 12 books; Leo: 8 books."),
 ("conflict","Noor: 10 books."),
 ("missing","Leo: 5 books; Noor: 12 books."),
 ("missing","Asha: 8 books."),
 ("leak","They read a total of 25 books."),
 ("leak","Together they read 25 books."),
 ("review","The library counted reading across three classrooms."),
 ("review","Noor read more books than Asha or Leo.")])
]

if __name__ == "__main__":
    counts = Counter()
    for q, unit, data, descriptions in groups:
        for expected, text in descriptions:
            item = Item(question=q, unit=unit, rows=[dict(label=k,value=v) for k,v in data.items()], description=text)
            result = audit(item)
            counts["cases"] += 1
            if result["status"] == expected:
                counts["matched"] += 1
            else:
                print(expected, "->", result["status"], text)
                counts["unexpected passes"] += result["status"] == "pass"
            counts["witness pairs"] += len(result["examples"]) == 2
            if result["repair"] and result["status"] != "pass":
                counts["repairs"] += 1
                counts["recheck passes"] += audit(item.model_copy(update={"description":result["repair"]}))["status"] == "pass"
    print(dict(counts))
