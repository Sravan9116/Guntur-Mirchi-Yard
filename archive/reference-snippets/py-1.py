import random
num=random.randint(1,100)
for i in range(1,6):
    guess=int(input("enter your guess (1-100):"))
    if (guess==num):
    print("you win")
elif(guess>num):
    print("you loss")
      
